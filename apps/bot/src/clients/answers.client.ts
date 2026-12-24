import type { Answer, CreateAnswerDTO, UpdateAnswerDTO } from '../types'
import { Client } from './client'

export class AnswersClient extends Client {
  async createAnswer(data: CreateAnswerDTO): Promise<Answer> {
    const response = await this.client.post<Answer>(`/answers`, data)
    return response.data
  }

  async findAnswerByPollId(pollId: string): Promise<Answer[]> {
    const response = await this.client.get(`/answers`, {
      params: {
        'where[poll_id][equals]': pollId,
      },
    })
    return response.data.docs as Answer[]
  }

  async updateAnswer(id: string, data: UpdateAnswerDTO): Promise<Answer> {
    const response = await this.client.patch<Answer>(`/answers/${id}`, data)
    return response.data
  }
}
