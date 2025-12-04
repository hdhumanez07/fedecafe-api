import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Task } from './task.entity';

export enum PriorityLevel {
  URGENTE = 'Urgente',
  NORMAL = 'Normal',
  BAJO = 'Bajo',
}

@Entity('priorities')
export class Priority {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: PriorityLevel,
    unique: true,
  })
  name: PriorityLevel;

  @Column({ type: 'text', nullable: true })
  description: string;

  @OneToMany(() => Task, (task) => task.priority)
  tasks: Task[];
}
