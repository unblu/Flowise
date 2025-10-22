import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { IEvaluation } from '../../Interface'

@Entity()
export class Evaluation implements IEvaluation {
    @PrimaryGeneratedColumn('uuid')
    id: string

    @Column({ type: 'text' })
    average_metrics: string

    @Column({ type: 'text' })
    additionalConfig: string

    @Column({ type: 'varchar' })
    name: string

    @Column({ type: 'varchar' })
    evaluationType: string

    @Column({ type: 'varchar' })
    chatflowId: string

    @Column({ type: 'varchar' })
    chatflowName: string

    @Column({ type: 'varchar' })
    datasetId: string

    @Column({ type: 'varchar' })
    datasetName: string

    @Column({ type: 'varchar' })
    status: string

    @UpdateDateColumn()
    runDate: Date

    @Column({ nullable: true, type: 'text' })
    workspaceId?: string
}
