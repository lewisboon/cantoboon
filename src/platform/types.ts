/**
 * The only things the app needs from whoever hosts it. Moving host means
 * writing a new file next to this one; nothing else in src/ should change.
 */
export interface Database {
  all<Row>(sql: string, params?: (string | number)[]): Promise<Row[]>;
}

export interface Platform {
  db: Database;
  /** Returns false when this visitor has made too many API requests. */
  allowRequest?(request: Request): Promise<boolean>;
}
