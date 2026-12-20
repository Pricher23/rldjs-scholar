// The cleaned CSV files in data/out/, in the order they must be loaded (parents before children),
// with each table's primary key. Shared by data/import.mjs and the database tests.

export const TABLES = [
  { name: 'works', key: 'id' },
  { name: 'works_internal', key: 'work_id' },
  { name: 'people', key: 'id' },
  { name: 'work_people', key: 'work_id,person_id,role' },
  { name: 'institutions', key: 'id' },
  { name: 'work_institutions', key: 'work_id,institution_id,role' },
  { name: 'subjects', key: 'id' },
  { name: 'work_subjects', key: 'work_id,subject_id' },
  { name: 'original_works', key: 'id' },
  { name: 'work_originals', key: 'work_id,original_work_id' },
  { name: 'other_names', key: 'id' },
  { name: 'review_items', key: 'id' },
]

// Text columns that are never null: an empty cell there means an empty string, not "unknown".
export const NOT_NULL_TEXT = {
  people: ['given_name'],
  works_internal: ['comments'],
  review_items: ['current_value', 'suggested_value', 'explanation'],
}

// Everything a backup holds (data/backup.mjs), in the order a restore loads it (data/restore.mjs).
export const BACKUP_TABLES = [
  ...TABLES,
  { name: 'work_files', key: 'id' },
  { name: 'site_settings', key: 'key' },
  { name: 'user_roles', key: 'user_id,role' },
]

// The storage bucket that holds the uploaded PDFs and images.
export const BUCKET = 'work-files'
