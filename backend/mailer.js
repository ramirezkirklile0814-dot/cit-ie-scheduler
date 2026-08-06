const nodemailer = require('nodemailer');

const transporter = (process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD)
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD,
      },
    })
  : null;

// Fire-and-forget: booking notifications never block or fail the request that triggered them.
async function sendBookingNotification(event) {
  if (!transporter || !event.teacher_email) return;

  const subject = `New ${event.activity_type} session booked — ${event.date}`;
  const lines = [
    `A new ${event.activity_type} session has been booked with you.`,
    '',
    `Thesis Track: ${event.thesis_track}`,
    `Group: ${event.group_number}`,
    `Date: ${event.date}`,
    `Time: ${event.start_time_str}–${event.end_time_str}`,
  ];
  if (event.session_name) lines.push(`Session: ${event.session_name}`);

  try {
    await transporter.sendMail({
      from: `"CIT-U IE Scheduler" <${process.env.EMAIL_USER}>`,
      to: event.teacher_email,
      subject,
      text: lines.join('\n'),
    });
  } catch (err) {
    console.error('Failed to send booking notification email:', err.message);
  }
}

module.exports = { sendBookingNotification };
