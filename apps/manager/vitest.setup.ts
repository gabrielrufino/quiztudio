// Any setup scripts you might need go here

// Integration tests write to MongoDB: always use the isolated test database from `.env.e2e`.
import { loadTestEnv } from './tests/helpers/testEnv'

loadTestEnv()
