package resetmail

import (
	"crypto/tls"
	"errors"
	"net"
	"net/mail"
	"net/smtp"
	"net/url"
	"os"
	"time"
)

type Mailer struct {
	address, from, username, password string
	origin                            *url.URL
}

func FromEnv() Mailer {
	address := os.Getenv("VERO_SMTP_ADDR")
	from, fromErr := mail.ParseAddress(os.Getenv("VERO_SMTP_FROM"))
	origin, originErr := url.Parse(os.Getenv("VERO_APP_ORIGIN"))
	if address == "" || fromErr != nil || originErr != nil || origin.Host == "" || origin.Scheme != "https" && origin.Scheme != "http" {
		return Mailer{}
	}
	return Mailer{address: address, from: from.Address, origin: origin, username: os.Getenv("VERO_SMTP_USER"), password: os.Getenv("VERO_SMTP_PASSWORD")}
}

func (m Mailer) Configured() bool { return m.origin != nil }

func (m Mailer) SendPasswordReset(email, token string) error {
	link := *m.origin
	link.Path, link.RawQuery, link.Fragment = "/forgot-password", "", "token="+token
	return m.send(m.from, email, link.String())
}

func (m Mailer) send(from, to, link string) error {
	host, _, err := net.SplitHostPort(m.address)
	if err != nil {
		return err
	}
	conn, err := net.DialTimeout("tcp", m.address, 5*time.Second)
	if err != nil {
		return err
	}
	defer conn.Close()
	if err = conn.SetDeadline(time.Now().Add(10 * time.Second)); err != nil {
		return err
	}
	c, err := smtp.NewClient(conn, host)
	if err != nil {
		return err
	}
	defer c.Close()
	if ok, _ := c.Extension("STARTTLS"); !ok {
		return errors.New("SMTP STARTTLS is required")
	}
	if err = c.StartTLS(&tls.Config{ServerName: host, MinVersion: tls.VersionTLS12}); err != nil {
		return err
	}
	if username := m.username; username != "" {
		if err = c.Auth(smtp.PlainAuth("", username, m.password, host)); err != nil {
			return err
		}
	}
	if err = c.Mail(from); err != nil {
		return err
	}
	if err = c.Rcpt(to); err != nil {
		return err
	}
	stream, err := c.Data()
	if err != nil {
		return err
	}
	_, err = stream.Write([]byte("From: " + from + "\r\nTo: " + to + "\r\nSubject: Reset your Vero password\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nThis link expires in 20 minutes.\r\n\r\n" + link + "\r\n\r\nIf you didn't request a reset, you can ignore this email.\r\n"))
	if closeErr := stream.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return c.Quit()
}
