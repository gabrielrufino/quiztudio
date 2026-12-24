import type { Institution } from '../types/institution'
import { Client } from './client'

export class InstitutionClient extends Client {
  async getInstitution(): Promise<Institution | null> {
    try {
      const response = await this.client.get<Institution>('/globals/institution')
      return response.data
    }
    catch {
      return null
    }
  }
}
