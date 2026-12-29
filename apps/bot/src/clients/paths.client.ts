import type { Path } from '../types'
import { Client } from './client'

export class PathsClient extends Client {
  public async getAll(): Promise<Path[]> {
    const response = await this.client.get<{ docs: Path[] }>('/paths')
    return response.data.docs
  }
}
