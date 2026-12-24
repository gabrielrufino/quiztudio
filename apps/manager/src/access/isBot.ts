import type { Access } from 'payload'

/**
 * Access control for the Answers collection.
 * Answers are received exclusively from the Quiztudio Telegram bot
 * (role: 'bot' in the users collection). Only bot-authenticated
 * requests may create, update, or delete answer records.
 */
export const isBot: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  return user.role === 'bot'
}
