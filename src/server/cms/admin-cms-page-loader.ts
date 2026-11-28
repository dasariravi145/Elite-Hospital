import 'server-only';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import type { CmsContentPageEntity } from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  getContentPageWithRevisionsForAdmin,
  listContentPagesForAdmin,
  saveContentPageDraftByAdmin,
} from '@/services/admin/cms-content-governance-service';

/**
 * Resolves an existing managed CMS page by `pageKey` or initializes an
 * unapproved draft record when authorised staff open a section editor.
 */
export async function loadOrSeedCmsPageByKey(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly pageKey: string;
  readonly defaultSlug: string;
  readonly defaultTitleEn: string;
  readonly defaultTitleTe: string;
  readonly requiresClinicalReview?: boolean;
  readonly correlationId: string;
}) {
  return withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const pages = await listContentPagesForAdmin(
      { caller: input.caller, correlationId: input.correlationId },
      uow,
    );
    const existing: CmsContentPageEntity | undefined = pages.find(
      (p) => p.pageKey === input.pageKey,
    );
    if (existing) {
      return getContentPageWithRevisionsForAdmin(
        {
          caller: input.caller,
          pageId: existing.id,
          correlationId: input.correlationId,
        },
        uow,
      );
    }

    if (input.caller.permissions.includes('content.create')) {
      const created = await saveContentPageDraftByAdmin(
        {
          caller: input.caller,
          pageKey: input.pageKey,
          slug: input.defaultSlug,
          title: { en: input.defaultTitleEn, te: input.defaultTitleTe },
          requiresClinicalReview: Boolean(input.requiresClinicalReview),
          draftBlocks: [
            {
              id: `${input.pageKey}-intro`,
              type: 'heading',
              order: 0,
              isVisible: true,
              title: { en: input.defaultTitleEn, te: input.defaultTitleTe },
              body: {
                en: 'Initial structured hospital CMS draft awaiting editorial/clinical review.',
                te: '',
              },
            },
          ],
          changeSummary: `Initialized ${input.pageKey} draft section`,
          knowledgeEligible: true,
          correlationId: input.correlationId,
        },
        uow,
      );
      return {
        page: created.page,
        revisions: [created.revision],
        approvals: [],
      };
    }

    return null;
  });
}
