const nodemailer = require('nodemailer');

let transporterPromise = null;

const getTransporter = async () => {
  if (transporterPromise) return transporterPromise;
  if (process.env.EMAIL_HOST && process.env.EMAIL_USERNAME && process.env.EMAIL_PASSWORD) {
    const port = parseInt(process.env.EMAIL_PORT || '465', 10);
    const secure = (process.env.EMAIL_SECURE || '').toLowerCase() === 'true' || port === 465;
    const tReal = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port,
      secure,
      pool: true,
      maxConnections: 5,
      maxMessages: Infinity,
      auth: { user: process.env.EMAIL_USERNAME, pass: process.env.EMAIL_PASSWORD },
      tls: { minVersion: 'TLSv1.2', servername: process.env.EMAIL_HOST },
      connectionTimeout: 15000,
      socketTimeout: 15000,
    });
    transporterPromise = Promise.resolve(tReal);
    return transporterPromise;
  }
  if (process.env.NODE_ENV !== 'production' && process.env.ETHEREAL_USER && process.env.ETHEREAL_PASS) {
    const t = nodemailer.createTransport({ host: 'smtp.ethereal.email', port: 587, pool: true, maxConnections: 2, maxMessages: Infinity, auth: { user: process.env.ETHEREAL_USER, pass: process.env.ETHEREAL_PASS } });
    transporterPromise = Promise.resolve(t);
    return transporterPromise;
  }
  if (process.env.NODE_ENV !== 'production') {
    const account = await nodemailer.createTestAccount();
    const t2 = nodemailer.createTransport({ host: 'smtp.ethereal.email', port: 587, pool: true, maxConnections: 2, maxMessages: Infinity, auth: { user: account.user, pass: account.pass } });
    transporterPromise = Promise.resolve(t2);
    return transporterPromise;
  }
  throw new Error('Email transport is not configured');
};

const sendEmail = async (options) => {
  const transporter = await getTransporter();
  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USERNAME || 'noreply@doavoting.com';
  const mailOptions = {
    from: `Victim DAO <${fromAddr}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html || undefined,
    replyTo: fromAddr,
    envelope: { from: fromAddr, to: options.email },
    headers: { 'List-Unsubscribe': `<mailto:${fromAddr}>`, 'X-Mailer': 'VictimDAO System' },
  };
  return transporter.sendMail(mailOptions);
};

const sendPasswordResetEmail = async ({ email, token }) => {
  const resetURL = `${process.env.CLIENT_URL}/reset-password/${token}`;

  const message = `Forgot your password? Use the link to reset: ${resetURL}`;
  const html = `<p>Forgot your password?</p><p>Click the link below to reset it (valid for 10 minutes):</p><p><a href="${resetURL}">${resetURL}</a></p>`;

  try {
    await sendEmail({ email, subject: 'Your password reset token (valid for 10 min)', message, html });
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw new Error('There was an error sending the email. Please try again later.');
  }
};

module.exports = { sendPasswordResetEmail, getTransporter, sendEmail };