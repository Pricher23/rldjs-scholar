// The site's addresses. Record ids (RLDJS-0042) never change, so these links stay valid.
import type { Work } from './types'

export const workHref = (work: Pick<Work, 'publicId'>) => `/work/${work.publicId}`
export const personHref = (id: string) => `/person/${id}`
export const subjectHref = (id: string) => `/search?subject=${encodeURIComponent(id)}`
export const typeHref = (type: string) => `/search?type=${encodeURIComponent(type)}`
