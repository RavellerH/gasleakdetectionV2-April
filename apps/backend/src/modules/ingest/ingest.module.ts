import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MqttIngestService } from './mqtt-ingest.service';
import { NodeRedTopologyService } from './nodered-topology.service';
import { MeshResolver } from './mesh.resolver';
import { StatusResolver } from './status.resolver';

@Module({
  providers: [MqttIngestService, NodeRedTopologyService, MeshResolver, StatusResolver, PrismaService],
})
export class IngestModule {}
