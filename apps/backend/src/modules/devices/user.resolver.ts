import { Args, Context, Mutation, Query, Resolver, Int } from '@nestjs/graphql';
import { User, CreateUserInput, UpdateUserInput, LoginResult, AnalyticsStats, EventLog, CreateEventLogInput } from './device.model';
import { DeviceService } from './device.service';
import { UseGuards } from '@nestjs/common';
import { AdminGuard, GqlAuthGuard, allowedRu, assertRu, scopeRu, siteRu, type AuthTokenPayload } from '../auth/auth';
import { RuSite } from './device.model';

@Resolver(() => User)
export class UserResolver {
  constructor(private readonly deviceService: DeviceService) {}

  @Query(() => AnalyticsStats)
  @UseGuards(GqlAuthGuard)
  async getAnalytics(
    @Args('ruId', { type: () => String, nullable: true }) ruId: string | undefined,
    @Args('hours', { type: () => Int, nullable: true }) hours: number | undefined,
    @Context('user') user: AuthTokenPayload,
  ): Promise<AnalyticsStats> {
    return this.deviceService.getAnalytics(scopeRu(user, ruId), hours ?? 24);
  }

  @Query(() => [User])
  @UseGuards(GqlAuthGuard, AdminGuard)
  async users(@Context('user') user: AuthTokenPayload): Promise<User[]> {
    return this.deviceService.users(allowedRu(user));
  }

  @Query(() => String, { nullable: true })
  siteRu(): string | null {
    return siteRu();
  }

  @Query(() => LoginResult)
  async login(
    @Args('email', { type: () => String }) email: string,
    @Args('password', { type: () => String }) password: string,
  ): Promise<LoginResult> {
    return this.deviceService.login(email, password);
  }

  @Query(() => [RuSite])
  @UseGuards(GqlAuthGuard)
  async ruSites(@Context('user') user: AuthTokenPayload): Promise<{ id: string }[]> {
    return this.deviceService.getRuSites(allowedRu(user));
  }

  @Mutation(() => User)
  @UseGuards(GqlAuthGuard, AdminGuard)
  async createUser(
    @Args('input', { type: () => CreateUserInput }) input: CreateUserInput,
    @Args('creatorId', { type: () => String }) creatorId: string,
    @Context('user') user: AuthTokenPayload,
  ): Promise<User> {
    assertRu(user, input.ruId);
    return this.deviceService.createUser(input, creatorId);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard, AdminGuard)
  async deleteUser(
    @Args('id', { type: () => String }) id: string,
    @Context('user') user: AuthTokenPayload,
  ): Promise<boolean> {
    assertRu(user, await this.deviceService.userRu(id));
    return this.deviceService.deleteUser(id);
  }

  @Mutation(() => User)
  @UseGuards(GqlAuthGuard, AdminGuard)
  async updateUser(
    @Args('id', { type: () => String }) id: string,
    @Args('input', { type: () => UpdateUserInput }) input: UpdateUserInput,
    @Context('user') user: AuthTokenPayload,
  ): Promise<User> {
    assertRu(user, await this.deviceService.userRu(id));
    if (input.ruId !== undefined) assertRu(user, input.ruId);
    return this.deviceService.updateUser(id, input);
  }

  @Query(() => [EventLog])
  @UseGuards(GqlAuthGuard)
  async eventLogs(
    @Args('ruId', { type: () => String, nullable: true }) ruId: string | undefined,
    @Args('limit', { type: () => Int, nullable: true }) limit: number | undefined,
    @Context('user') user: AuthTokenPayload,
  ): Promise<EventLog[]> {
    return this.deviceService.getEventLogs({ ruId: scopeRu(user, ruId), limit });
  }

  @Mutation(() => EventLog)
  @UseGuards(GqlAuthGuard)
  async createEventLog(
    @Args('input', { type: () => CreateEventLogInput }) input: CreateEventLogInput,
    @Context('user') user: AuthTokenPayload,
  ): Promise<EventLog> {
    if (allowedRu(user) !== 'ALL') input.ruId = allowedRu(user);
    return this.deviceService.createEventLog(input);
  }

  @Mutation(() => EventLog)
  @UseGuards(GqlAuthGuard)
  async acknowledgeEvent(
    @Args('id', { type: () => String }) id: string,
    @Args('note', { type: () => String }) note: string,
    @Args('operatorId', { type: () => String }) operatorId: string,
    @Args('operatorEmail', { type: () => String }) operatorEmail: string,
    @Context('user') user: AuthTokenPayload,
  ): Promise<EventLog> {
    assertRu(user, await this.deviceService.eventRu(id));
    return this.deviceService.acknowledgeEvent(id, note, operatorId, operatorEmail);
  }
}
