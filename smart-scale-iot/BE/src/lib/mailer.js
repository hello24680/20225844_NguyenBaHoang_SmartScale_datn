const nodemailer = require('nodemailer');
const path = require('path');

// Logo thương hiệu nhúng CID inline (Gmail không render SVG) — PNG render từ FE public/logo.svg
const logoAttachment = {
  filename: 'logo.png',
  path: path.join(__dirname, '../assets/logo-email.png'),
  cid: 'brandlogo',
};
const brandHeaderHtml = `
            <img src="cid:brandlogo" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;" />
            <span style="font-size:22px;font-weight:bold;color:#0d9fe7;letter-spacing:0.5px;vertical-align:middle;padding-left:8px;">Smart Scale</span>`;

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

// Template email mã 4 số dùng chung (đặt lại mật khẩu + đăng ký) — table + inline style cho Gmail/Outlook.
const buildCodeEmailHtml = ({ intro, code }) => `
  <div style="margin:0;padding:0;background-color:#f3f4f6;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:16px;font-family:Arial,Helvetica,sans-serif;">
          <tr><td align="center" style="padding:36px 24px 4px;">${brandHeaderHtml}
          </td></tr>
          <tr><td align="center" style="padding:12px 24px 0;">
            <h1 style="margin:0;font-size:26px;color:#111827;font-weight:bold;">Mã xác thực</h1>
          </td></tr>
          <tr><td align="center" style="padding:16px 36px 0;">
            <p style="margin:0;font-size:15px;line-height:1.6;color:#6b7280;">
              ${intro}<br/>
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

// Gửi mã đặt lại mật khẩu (4 chữ số, hết hạn 5 phút).
const sendResetCode = async (email, code) => {
  const from = process.env.MAIL_FROM || `Smart Scale <${process.env.MAIL_USER}>`;
  await getTransporter().sendMail({
    from,
    to: email,
    subject: '【Smart Scale】Mã xác thực đặt lại mật khẩu',
    html: buildCodeEmailHtml({ intro: 'Mã xác thực để đặt lại mật khẩu của bạn đã được tạo.', code }),
    attachments: [logoAttachment],
  });
};

// Gửi mã xác thực email khi đăng ký tài khoản (4 chữ số, hết hạn 5 phút).
const sendRegisterCode = async (email, code) => {
  const from = process.env.MAIL_FROM || `Smart Scale <${process.env.MAIL_USER}>`;
  await getTransporter().sendMail({
    from,
    to: email,
    subject: '【Smart Scale】Mã xác thực đăng ký tài khoản',
    html: buildCodeEmailHtml({ intro: 'Mã xác thực để đăng ký tài khoản Smart Scale của bạn đã được tạo.', code }),
    attachments: [logoAttachment],
  });
};

// Format thời điểm theo giờ VN (formatToParts → ổn định mọi phiên bản ICU/Node).
const formatVNDateTime = (date) => {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(new Date(date));
  const p = (type) => parts.find((x) => x.type === type)?.value || '';
  return `${p('day')}/${p('month')}/${p('year')} ${p('hour')}:${p('minute')}`;
};

// Gửi email kết quả 1 lượt cân (cân nặng kg + thời điểm).
const sendWeighInNotification = async (email, { name, weight, timestamp }) => {
  const from = process.env.MAIL_FROM || `Smart Scale <${process.env.MAIL_USER}>`;
  const kg = Number(weight).toFixed(2);
  const when = formatVNDateTime(timestamp);
  const safeName = name ? String(name) : 'bạn';
  const html = `
  <div style="margin:0;padding:0;background-color:#f3f4f6;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:16px;font-family:Arial,Helvetica,sans-serif;">
          <tr><td align="center" style="padding:36px 24px 4px;">${brandHeaderHtml}
          </td></tr>
          <tr><td align="center" style="padding:12px 24px 0;">
            <h1 style="margin:0;font-size:24px;color:#111827;font-weight:bold;">Kết quả lượt cân</h1>
          </td></tr>
          <tr><td align="center" style="padding:16px 36px 0;">
            <p style="margin:0;font-size:15px;line-height:1.6;color:#6b7280;">
              Chào ${safeName}, bạn vừa có một lượt cân mới.
            </p>
          </td></tr>
          <tr><td align="center" style="padding:24px 36px 8px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr><td align="center" style="background-color:#e8f5fc;border-radius:12px;padding:22px;">
                <span style="font-size:40px;font-weight:bold;letter-spacing:1px;color:#0f172a;">${kg} kg</span>
              </td></tr>
            </table>
          </td></tr>
          <tr><td align="center" style="padding:8px 36px 0;">
            <p style="margin:0;font-size:14px;color:#6b7280;">Thời điểm: <b style="color:#111827;">${when}</b></p>
          </td></tr>
          <tr><td align="center" style="padding:24px 36px 36px;">
            <p style="margin:0;font-size:12px;line-height:1.6;color:#9ca3af;">
              Bạn nhận email này vì đã bật thông báo lượt cân trong Cài đặt.<br/>
              Có thể tắt bất cứ lúc nào trong Settings · Notifications.
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </div>`;
  await getTransporter().sendMail({
    from,
    to: email,
    subject: `【Smart Scale】Kết quả cân: ${kg} kg`,
    html,
    attachments: [logoAttachment],
  });
};

module.exports = { sendResetCode, sendRegisterCode, sendWeighInNotification };
