const nodemailer = require('nodemailer');

// Tạo transporter 1 lần, lazy (sau khi dotenv đã load ở server.js).
let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false, // STARTTLS trên 587
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
    });
  }
  return transporter;
};

// Gửi mã đặt lại mật khẩu (4 chữ số, hết hạn 5 phút) tới email người dùng.
const sendResetCode = async (email, code) => {
  const from = process.env.MAIL_FROM || `Smart Scale <${process.env.MAIL_USER}>`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#0d9fe7">Smart Scale — Đặt lại mật khẩu</h2>
      <p>Mã xác nhận của bạn là:</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#111">${code}</p>
      <p>Mã có hiệu lực trong <b>5 phút</b>. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
    </div>`;
  await getTransporter().sendMail({
    from,
    to: email,
    subject: 'Mã đặt lại mật khẩu — Smart Scale',
    html,
  });
};

module.exports = { sendResetCode };
