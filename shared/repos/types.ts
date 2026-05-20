export type GuildId = string;
export type UserId = string;

export interface BaseEntity {
  id: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}
