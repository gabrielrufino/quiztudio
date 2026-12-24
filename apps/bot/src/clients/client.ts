import type { AxiosInstance } from 'axios'
import process from 'node:process'
import axios from 'axios'

export abstract class Client {
  protected readonly client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: `${process.env.MANAGER_BASE_URL}/api`,
      headers: {
        Authorization: `users API-Key ${process.env.MANAGER_TOKEN}`,
      },
    })
  }
}
