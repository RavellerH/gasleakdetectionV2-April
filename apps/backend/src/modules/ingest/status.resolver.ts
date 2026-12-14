import { Field, Int, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { MqttIngestService } from './mqtt-ingest.service';
import { NodeRedTopologyService } from './nodered-topology.service';

@ObjectType()
export class LinkStatus {
  @Field() enabled!: boolean;
  @Field() ok!: boolean;
  @Field({ nullable: true }) lastAt?: string;
  @Field({ nullable: true }) error?: string;
}

@ObjectType()
export class SystemStatus {
  @Field() version!: string;
  @Field() mqtt!: LinkStatus;
  @Field() nodeRed!: LinkStatus;
  @Field(() => Int) offlineAfterSec!: number;
}

// Installed package: app/VERSION next to app/backend. Development: the monorepo package.json.
function readVersion(): string {
  const file = resolve(process.cwd(), '..', 'VERSION');
  if (existsSync(file)) return readFileSync(file, 'utf8').trim();
  try {
    return JSON.parse(readFileSync(resolve(process.cwd(), '..', '..', 'package.json'), 'utf8')).version ?? 'dev';
  } catch {
    return 'dev';
  }
}
const VERSION = readVersion();

@Resolver()
export class StatusResolver {
  constructor(private readonly mqtt: MqttIngestService, private readonly nodered: NodeRedTopologyService) {}

  /** Public: version and whether the live-data links work. No addresses or credentials. */
  @Query(() => SystemStatus)
  systemStatus(): SystemStatus {
    const nr = this.nodered.state();
    return {
      version: VERSION,
      mqtt: {
        enabled: this.mqtt.enabled,
        ok: this.mqtt.connected,
        lastAt: this.mqtt.lastMessageAt?.toISOString(),
        error: this.mqtt.enabled && !this.mqtt.connected ? (this.mqtt.lastError ?? 'not connected') : undefined,
      },
      nodeRed: {
        enabled: nr.enabled,
        ok: nr.reachable,
        lastAt: this.nodered.lastOkAt?.toISOString(),
        error: nr.enabled && !nr.reachable ? (nr.error ?? 'not reached yet') : undefined,
      },
      offlineAfterSec: Math.round(this.mqtt.offlineAfterMs / 1000),
    };
  }
}
