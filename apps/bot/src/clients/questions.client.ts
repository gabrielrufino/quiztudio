import type { Question } from '../types'
import { Client } from './client'

export class QuestionsClient extends Client {
  public async getQuestions(): Promise<Question[]> {
    const response = await this.client.get(`/questions`)
    return response.data.docs as Question[]
  }

  public async getQuestionById(id: string): Promise<Question> {
    const response = await this.client.get(`/questions/${id}`)
    return response.data
  }

  public async countByLesson(lessonKey: string): Promise<number> {
    const response = await this.client.get<{ totalDocs: number }>(`/questions`, {
      params: {
        'where[lessonKeys.ref][equals]': lessonKey,
        'limit': 1,
      },
    })
    return response.data.totalDocs
  }

  public async getRandomQuestion(
    telegramId: string,
    options?: { lessonId?: string, pathId?: string },
  ): Promise<Question | null> {
    try {
      const params = new URLSearchParams({ telegram_id: telegramId })
      if (options?.lessonId)
        params.set('lesson_id', options.lessonId)
      if (options?.pathId)
        params.set('path_id', options.pathId)
      const response = await this.client.get<Question>(`/questions/random?${params.toString()}`)
      return response.data
    }
    catch (error: any) {
      if (error.response && error.response.status === 404) {
        return null
      }
      throw error
    }
  }
}
