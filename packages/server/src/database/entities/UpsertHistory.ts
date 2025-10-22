/* eslint-disable */
import { Entity, Column, PrimaryGeneratedColumn, Index, CreateDateColumn } from 'typeorm'
import { IUpsertHistory } from '../../Interface'

@Entity()
export class UpsertHistory implements IUpsertHistory {
    @PrimaryGeneratedColumn('uuid')
    id: string

    @Index()
    @Column({ type: 'varchar' })
    chatflowid: string

    @Column({ type: 'text' })
    result: string

    @Column({ type: 'text' })
    flowData: string

    @CreateDateColumn()
    date: Date
}
