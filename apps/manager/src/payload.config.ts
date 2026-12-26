import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Questions } from './collections/Questions'
import { Learners } from './collections/Learners'
import { Answers } from './collections/Answers'
import { Paths } from './collections/Paths'
import { XPTransactions } from './collections/XPTransactions'
import { BotConfig } from './collections/BotConfig'
import { ReminderSettings } from './collections/ReminderSettings'
import { Contests } from './collections/Contests'
import { ContestEntries } from './collections/ContestEntries'
import { Announcements } from './collections/Announcements'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    suppressHydrationWarning: true,
    components: {
      afterNavLinks: ['@/components/RankingNavLink#default'],
      views: {
        ranking: {
          Component: '@/components/RankingScreen#default',
          path: '/ranking',
          meta: {
            title: 'Learner Ranking',
          },
        },
      },
    },
  },
  collections: [
    Users,
    Media,
    Questions,
    Learners,
    Answers,
    Paths,
    XPTransactions,
    ReminderSettings,
    Contests,
    ContestEntries,
    Announcements,
  ],
  globals: [BotConfig],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: mongooseAdapter({
    url: process.env.DATABASE_URL || '',
  }),
  ...(process.env.SMTP_HOST ? {
    email: nodemailerAdapter({
      defaultFromAddress: process.env.SMTP_FROM_ADDRESS || 'noreply@quiztudio.com',
      defaultFromName: 'Quiztudio',
      transportOptions: {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: false, // STARTTLS for port 587
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      },
    }),
  } : {}),
  sharp,
  plugins: [],
})
