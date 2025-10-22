/* eslint-disable */
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm'
import { ILead } from '../../Interface'

@Entity()
export class Lead implements ILead {
    @PrimaryGeneratedColumn('uuid')
    id: string

    @Column({ type: 'varchar' })
    name?: string

    @Column({ type: 'varchar' })
    email?: string

    @Column({ type: 'varchar' })
    phone?: string

    @Column({ type: 'varchar' })
    chatflowid: string

    @Column({ type: 'varchar' })
    chatId: string

    @CreateDateColumn()
    createdDate: Date
}
