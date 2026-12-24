import type { Class } from '../types'
import { Client } from './client'

export interface MyClassResult {
  classes: Class[]
  isEmpty: boolean
}

export class ClassJoinClient extends Client {
  /**
   * Listar turmas em que o aluno est\u00e1 matriculado.
   */
  async getMyClasses(telegramId: string): Promise<MyClassResult> {
    const response = await this.client.get('/students', {
      params: {
        'where[telegramId][equals]': telegramId,
      },
    })
    const students = response.data.docs as any[]
    if (students.length === 0) {
      return { classes: [], isEmpty: true }
    }
    const student = students[0]
    const classIds = student.classes?.map((c: any) => (typeof c === 'object' ? c.id : c)) || []
    if (classIds.length === 0) {
      return { classes: [], isEmpty: true }
    }

    // Fetch all classes in a single request using $in query
    const response2 = await this.client.get('/classes', {
      params: {
        [`where[id][$in][]`]: classIds,
      },
    })
    const classes = (response2.data.docs as Class[])
      .filter(cls => classIds.includes(typeof cls === 'object' ? cls.id : cls))

    return { classes, isEmpty: false }
  }
}
