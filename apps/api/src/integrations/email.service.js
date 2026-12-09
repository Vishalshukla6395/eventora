import nodemailer from 'nodemailer';
import { EmailDeliveryModel } from './email.model.js';
import { RegistrationModel } from '../modules/registrations/registration.model.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
export async function deliverConfirmation(registrationId) {
  const claimed = await EmailDeliveryModel.findOneAndUpdate(
    {
      registrationId,
      $or: [
        { status: { $in: ['pending', 'failed'] } },
        { status: 'sending', lastAttemptAt: { $lt: new Date(Date.now() - 10 * 60000) } },
      ],
    },
    { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  if (!claimed) return;
  try {
    if (!env.SMTP_HOST) throw new Error('SMTP_NOT_CONFIGURED');
    const reg = await RegistrationModel.findById(registrationId).select('+qrToken');
    if (!reg) throw new Error('REGISTRATION_NOT_FOUND');
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
      connectionTimeout: 8000,
      socketTimeout: 10000,
    });
    const result = await transport.sendMail({
      from: env.EMAIL_FROM,
      to: reg.email,
      subject: `You're registered: ${reg.eventName}`,
      text: `Hi ${reg.name},\n\nYour place at ${reg.eventName} is confirmed.\nTicket: ${reg.ticketName}\nRegistration: ${reg.registrationId}\nWhen: ${reg.eventStartsAt}\nWhere: ${reg.eventVenue}\n\nView and download your ticket:\n${env.WEB_URL}/ticket/${reg.qrToken}\n\nSee you there,\n${reg.eventName} team`,
      messageId: `<${reg.registrationId}@eventora.local>`,
    });
    if (!result.accepted?.length) throw new Error('SMTP_REJECTED');
    await EmailDeliveryModel.updateOne(
      { _id: claimed._id },
      { $set: { status: 'sent', sentAt: new Date() } },
    );
  } catch {
    await EmailDeliveryModel.updateOne({ _id: claimed._id }, { $set: { status: 'failed' } });
    logger.warn({ deliveryId: claimed.id }, 'Confirmation delivery failed; retained for retry');
  }
}
