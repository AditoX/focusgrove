package app.focusgrove.mobile;

import android.os.SystemClock;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class LoginServer implements Closeable {
    private final ServerSocket server;
    private final String path, host;
    private final long deadline = SystemClock.elapsedRealtime() + 180000;

    LoginServer(String nonce) throws IOException {
        if (!nonce.matches("[0-9a-f]{64}")) throw new IOException();
        server = new ServerSocket(0, 4, InetAddress.getByName("127.0.0.1"));
        server.setSoTimeout(1000);
        path = "/" + nonce;
        host = "localhost:" + server.getLocalPort();
    }

    String url() { return "http://" + host + path; }
    @Override public void close() throws IOException { server.close(); }

    private static String line(InputStream in) throws IOException {
        StringBuilder s = new StringBuilder();
        while (s.length() < 8192) {
            int b = in.read();
            if (b == -1) throw new EOFException();
            if (b == 10) return s.toString();
            if (b != 13) s.append((char)b);
        }
        throw new IOException();
    }

    private static void respond(Socket socket, String status, byte[] data) throws IOException {
        String header = "HTTP/1.1 " + status + "\r\nContent-Type: text/html; charset=utf-8\r\n" +
                "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\n" +
                "Connection: close\r\nContent-Length: " + data.length + "\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(header.getBytes(StandardCharsets.US_ASCII));
        out.write(data);
        out.flush();
    }

    String receive(byte[] html) throws IOException {
        while (!server.isClosed() && SystemClock.elapsedRealtime() < deadline) {
            try (Socket socket = server.accept()) {
                socket.setSoTimeout(2500);
                DataInputStream in = new DataInputStream(new BufferedInputStream(socket.getInputStream()));
                String request = line(in);
                Map<String,String> headers = new HashMap<>();
                for (String h; !(h=line(in)).isEmpty();) {
                    int colon = h.indexOf(':');
                    if (colon < 1 || headers.size()>64) throw new IOException();
                    headers.put(h.substring(0,colon).toLowerCase(Locale.ROOT),h.substring(colon+1).trim());
                }
                boolean local = host.equals(headers.get("host"));
                if (local && request.equals("GET " + path + " HTTP/1.1")) {
                    respond(socket,"200 OK",html);
                } else if (local && request.equals("POST " + path + " HTTP/1.1")
                        && ("http://" + host).equals(headers.get("origin"))
                        && !headers.containsKey("transfer-encoding")) {
                    int size = Integer.parseInt(headers.get("content-length"));
                    if (size < 1 || size > 16384) continue;
                    byte[] body = new byte[size];
                    in.readFully(body);
                    respond(socket,"204 No Content",new byte[0]);
                    return new String(body,StandardCharsets.UTF_8);
                } else respond(socket,"403 Forbidden",new byte[0]);
            } catch (IOException | NumberFormatException ignored) {
                // Ignore incomplete connections, including browser preconnects.
            }
        }
        throw new IOException();
    }
}
