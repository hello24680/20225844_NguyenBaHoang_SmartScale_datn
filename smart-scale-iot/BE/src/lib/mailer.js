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
  // Layout dạng table + inline style để render ổn định trên Gmail/Outlook.
  const html = `
  <div style="margin:0;padding:0;background-color:#f3f4f6;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:16px;font-family:Arial,Helvetica,sans-serif;">
          <tr><td align="center" style="padding:36px 24px 4px;">
            <span style="font-size:22px;font-weight:bold;color:#0d9fe7;letter-spacing:0.5px;">⚖️ Smart Scale</span>
          </td></tr>
          <tr><td align="center" style="padding:12px 24px 0;">
            <h1 style="margin:0;font-size:26px;color:#111827;font-weight:bold;">Mã xác thực</h1>
          </td></tr>
          <tr><td align="center" style="padding:16px 36px 0;">
            <p style="margin:0;font-size:15px;line-height:1.6;color:#6b7280;">
              Mã xác thực để đặt lại mật khẩu của bạn đã được tạo.<br/>
              Hãy dùng mã dưới đây để tiếp tục.
            </p>
          </td></tr>
          <tr><td align="center" style="padding:24px 36px 8px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr><td align="center" style="background-color:#e8f5fc;border-radius:12px;padding:22px;">
                <span style="font-size:38px;font-weight:bold;letter-spacing:12px;color:#0f172a;">${code}</span>
              </td></tr>
            </table>
          </td></tr>
          <tr><td align="center" style="padding:4px 36px 0;">
            <p style="margin:0;font-size:14px;color:#6b7280;">Mã có hiệu lực trong <b style="color:#111827;">5 phút</b>.</p>
          </td></tr>
          <tr><td align="center" style="padding:24px 36px 36px;">
            <p style="margin:0;font-size:12px;line-height:1.6;color:#9ca3af;">
              Email này được gửi tới người đã yêu cầu mã xác thực.<br/>
              Nếu bạn không có yêu cầu này, vui lòng bỏ qua email.
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </div>`;
  await getTransporter().sendMail({
    from,
    to: email,
    subject: '【Smart Scale】Mã xác thực đặt lại mật khẩu',
    html,
  });
};

module.exports = { sendResetCode };
