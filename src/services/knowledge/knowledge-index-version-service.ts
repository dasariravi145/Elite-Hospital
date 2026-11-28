import 'server-only';
import { getServerEnv } from '@/config/env';
import { DomainError } from '@/domain/errors';
import type {
  EmbeddingProvider,
  KnowledgeIndexVersionEntity,
} from '@/domain/knowledge/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { sharedKnowledgeQueryCache } from './knowledge-cache-service';

export async function ensureActiveKnowledgeIndexVersion(input: {
  readonly uow: UnitOfWorkManager;
  readonly provider: EmbeddingProvider;
}): Promise<KnowledgeIndexVersionEntity> {
  return input.uow.inTransaction(
    { correlationId: 'kb-ensure-index-version' },
    async (repos) => {
      const existingActive = await repos.knowledge.getActiveIndexVersion();
      if (existingActive) {
        return existingActive;
      }
      const configuredTag = getServerEnv().AI_ACTIVE_INDEX_VERSION;
      return repos.knowledge.upsertIndexVersion({
        versionTag: configuredTag,
        providerName: input.provider.config.providerName,
        modelId: input.provider.config.modelId,
        configVersion: input.provider.config.configVersion,
        dimensions: input.provider.config.dimensions,
        status: 'ACTIVE',
        isActive: true,
        totalChunks: 0,
        embeddedChunks: 0,
      });
    });
}

export async function startKnowledgeIndexVersionBuild(input: {
  readonly uow: UnitOfWorkManager;
  readonly versionTag: string;
  readonly provider: EmbeddingProvider;
  readonly actorStaffId: string | null;
  readonly correlationId: string;
}): Promise<KnowledgeIndexVersionEntity> {
  const cleanTag = input.versionTag.trim();
  if (!/^[a-z0-9][a-z0-9._-]{1,62}$/i.test(cleanTag)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      internalMessage: 'Invalid knowledge index version tag format.',
    });
  }

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = (await repos.knowledge.listIndexVersions()).find(
        (v) => v.versionTag === cleanTag,
      );
      if (existing?.isActive) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          internalMessage: 'Target index version is already active.',
        });
      }

      const created = await repos.knowledge.upsertIndexVersion({
        versionTag: cleanTag,
        providerName: input.provider.config.providerName,
        modelId: input.provider.config.modelId,
        configVersion: input.provider.config.configVersion,
        dimensions: input.provider.config.dimensions,
        status: 'BUILDING',
        isActive: false,
        totalChunks: 0,
        embeddedChunks: 0,
      });

      await repos.auditEvents.append({
        actorType: input.actorStaffId ? 'administrator' : 'system',
        actorId: input.actorStaffId,
        action: 'knowledge.index_version.build_started',
        resourceType: 'knowledge_index_version',
        resourceId: created.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          versionTag: cleanTag,
          providerName: input.provider.config.providerName,
          modelId: input.provider.config.modelId,
          dimensions: input.provider.config.dimensions,
        },
        outcome: 'success',
      });

      return created;
    });
}

export async function activateKnowledgeIndexVersion(input: {
  readonly uow: UnitOfWorkManager;
  readonly targetVersionTag: string;
  readonly expectedProvider: EmbeddingProvider;
  readonly requireAllChunksEmbedded?: boolean;
  readonly actorStaffId: string | null;
  readonly correlationId: string;
}): Promise<KnowledgeIndexVersionEntity> {
  const activated = await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const versions = await repos.knowledge.listIndexVersions();
      const target = versions.find((v) => v.versionTag === input.targetVersionTag);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Target knowledge index version not found.',
        });
      }

      if (
        target.modelId !== input.expectedProvider.config.modelId ||
        target.dimensions !== input.expectedProvider.config.dimensions
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          internalMessage:
            'Target index version model or dimensions do not match active runtime configuration.',
        });
      }

      if (
        input.requireAllChunksEmbedded &&
        target.totalChunks > 0 &&
        target.embeddedChunks < target.totalChunks
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          internalMessage: 'Cannot activate index version until pending chunk embeddings complete.',
        });
      }

      const updated = await repos.knowledge.activateIndexVersion(target.versionTag);
      await repos.auditEvents.append({
        actorType: input.actorStaffId ? 'administrator' : 'system',
        actorId: input.actorStaffId,
        action: 'knowledge.index_version.activated',
        resourceType: 'knowledge_index_version',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          versionTag: updated.versionTag,
          dimensions: updated.dimensions,
          modelId: updated.modelId,
        },
        outcome: 'success',
      });

      return updated;
    });

  sharedKnowledgeQueryCache.invalidateAllForIndexVersion();
  return activated;
}

export async function rollbackKnowledgeIndexVersion(input: {
  readonly uow: UnitOfWorkManager;
  readonly fallbackVersionTag: string;
  readonly actorStaffId: string | null;
  readonly correlationId: string;
}): Promise<KnowledgeIndexVersionEntity> {
  const rolledBack = await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const versions = await repos.knowledge.listIndexVersions();
      const current = versions.find((v) => v.isActive) ?? null;
      const target = versions.find((v) => v.versionTag === input.fallbackVersionTag);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Rollback index version not found.',
        });
      }
      if (target.isActive) {
        return target;
      }

      const updated = await repos.knowledge.activateIndexVersion(target.versionTag);
      await repos.knowledge.upsertIndexVersion({
        versionTag: updated.versionTag,
        providerName: updated.providerName,
        modelId: updated.modelId,
        configVersion: updated.configVersion,
        dimensions: updated.dimensions,
        status: 'ACTIVE',
        isActive: true,
        totalChunks: updated.totalChunks,
        embeddedChunks: updated.embeddedChunks,
        rolledBackFromTag: current?.versionTag ?? null,
      });

      await repos.auditEvents.append({
        actorType: input.actorStaffId ? 'administrator' : 'system',
        actorId: input.actorStaffId,
        action: 'knowledge.index_version.rolled_back',
        resourceType: 'knowledge_index_version',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          fromVersionTag: current?.versionTag ?? 'none',
          toVersionTag: updated.versionTag,
        },
        outcome: 'success',
      });

      return updated;
    });

  sharedKnowledgeQueryCache.invalidateAllForIndexVersion();
  return rolledBack;
}
