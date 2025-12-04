import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Task } from './task.entity';

export enum StatusType {
  INICIADA = 'Iniciada',
  EN_PROCESO = 'En Proceso',
  TERMINADA = 'Terminada',
}

@Entity('statuses')
export class Status {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: StatusType,
    unique: true,
  })
  name: StatusType;

  @Column({ type: 'text', nullable: true })
  description: string;

  @OneToMany(() => Task, (task) => task.status)
  tasks: Task[];
}
