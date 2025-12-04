import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Priority } from './priority.entity';
import { Status } from './status.entity';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'timestamp', nullable: true })
  beginDate: Date;

  @Column({ type: 'timestamp', nullable: true })
  endDate: Date;

  @Column({ type: 'int', comment: 'Duration in minutes' })
  duration: number;

  @ManyToOne(() => Priority, (priority) => priority.tasks, { eager: true })
  @JoinColumn({ name: 'priorityId' })
  priority: Priority;

  @Column()
  priorityId: string;

  @ManyToOne(() => Status, (status) => status.tasks, { eager: true })
  @JoinColumn({ name: 'statusId' })
  status: Status;

  @Column()
  statusId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
