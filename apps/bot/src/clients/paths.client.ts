import type { Class, Path } from '../types'
import { Client } from './client'

export class PathsClient extends Client {
  public async getAll(): Promise<Path[]> {
    const response = await this.client.get<{ docs: Path[] }>('/paths')
    return response.data.docs
  }

  public async getByClass(classId: string): Promise<Path[]> {
    const response = await this.client.get<{ docs: Class[] }>(
      `/classes?where[id][equals]=${classId}&depth=1`,
    )
    const classes = response.data.docs as Class[]
    if (classes.length === 0) {
      return []
    }
    const classObj = classes[0]
    const pathIds = (classObj.paths || [])
      .map((p: string | Path) => (typeof p === 'object' ? p.id : p))
      .filter(Boolean) as string[]

    if (pathIds.length === 0) {
      return []
    }
    const pathsResponse = await this.client.get<{ docs: Path[] }>(
      `/paths?where[id][in][]=${pathIds.join('&where[id][in][]=')}`,
    )
    return pathsResponse.data.docs
  }
}
