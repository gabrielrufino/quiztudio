import type { Class } from '../types'
import { Client } from './client'

export class ClassesClient extends Client {
  async findAll(): Promise<Class[]> {
    const response = await this.client.get('/classes', {
      params: { limit: 10000, depth: 2 },
    })
    return response.data.docs as Class[]
  }

  async findById(id: string): Promise<Class | null> {
    try {
      const response = await this.client.get<Class>(`/classes/${id}`, {
        params: { depth: 2 },
      })
      return response.data
    }
    catch {
      return null
    }
  }
}
