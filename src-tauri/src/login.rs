use std::time::{Duration, Instant};
use tiny_http::{Header, Method, Response, Server};

#[tauri::command]
pub fn account_browser() -> Result<(), String> {
    open::that("https://focusgrove-aditox.vercel.app/#verify-email").map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn google_browser(nonce: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        receive(nonce, |url| open::that(url).map_err(|e| e.to_string()))
    })
    .await
    .map_err(|e| e.to_string())?
}

fn receive(
    nonce: String,
    launch: impl FnOnce(String) -> Result<(), String>,
) -> Result<String, String> {
    if nonce.len() != 64 || !nonce.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid sign-in request".into());
    }
    let server = Server::http("127.0.0.1:0").map_err(|e| e.to_string())?;
    let host = format!("localhost:{}", server.server_addr().to_ip().unwrap().port());
    let origin = format!("http://{host}");
    let path = format!("/{nonce}");
    let deadline = Instant::now() + Duration::from_secs(180);
    launch(format!("{origin}{path}"))?;
    while Instant::now() < deadline {
        let Some(mut request) = server
            .recv_timeout(Duration::from_secs(1))
            .map_err(|e| e.to_string())?
        else {
            continue;
        };
        let has_header = |key: &'static str, value: &str| {
            request
                .headers()
                .iter()
                .any(|h| h.field.equiv(key) && h.value.as_str() == value)
        };
        if request.url() != path || !has_header("Host", &host) {
            let _ = request.respond(Response::empty(404));
            continue;
        }
        if request.method() == &Method::Get {
            let mut html =
                Response::from_data(include_bytes!("../../dist-desktop/login.html").as_slice());
            for (key, value) in [
                ("Content-Type", "text/html; charset=utf-8"),
                ("Cache-Control", "no-store"),
                ("X-Frame-Options", "DENY"),
                ("Referrer-Policy", "no-referrer"),
            ] {
                html.add_header(Header::from_bytes(key, value).unwrap());
            }
            let _ = request.respond(html);
        } else if request.method() == &Method::Post
            && has_header("Origin", &origin)
            && matches!(request.body_length(), Some(1..=16384))
        {
            let mut body = String::new();
            request
                .as_reader()
                .read_to_string(&mut body)
                .map_err(|e| e.to_string())?;
            let _ = request.respond(Response::empty(204));
            return Ok(body);
        } else {
            let _ = request.respond(Response::empty(403));
        }
    }
    Err("Sign-in timed out".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{Read, Write},
        net::TcpStream,
        sync::mpsc,
    };

    #[test]
    fn login_requires_matching_origin_and_path() {
        let (tx, rx) = mpsc::channel();
        let handle = std::thread::spawn(move || {
            receive("b".repeat(64), |url| {
                tx.send(url).map_err(|e| e.to_string())
            })
        });
        let url = rx.recv_timeout(Duration::from_secs(5)).unwrap();
        let (host, nonce) = url
            .strip_prefix("http://")
            .unwrap()
            .split_once('/')
            .unwrap();
        let post = |path: &str, origin: &str| {
            let mut socket = TcpStream::connect(host).unwrap();
            write!(socket,"POST /{path} HTTP/1.1\r\nHost: {host}\r\nOrigin: {origin}\r\nContent-Length: 6\r\nConnection: close\r\n\r\ncancel").unwrap();
            let mut reply = String::new();
            socket.read_to_string(&mut reply).unwrap();
            reply
        };
        let origin = format!("http://{host}");
        assert!(post("wrong", &origin).contains("404"));
        assert!(post(nonce, "https://example.org").contains("403"));
        assert!(post(nonce, &origin).contains("204"));
        assert_eq!(handle.join().unwrap().unwrap(), "cancel");
    }
}
