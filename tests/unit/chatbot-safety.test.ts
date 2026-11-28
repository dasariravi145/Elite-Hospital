import { describe, expect, it } from 'vitest';
import {
  buildClinicalBoundaryReply,
  buildEmergencyEscalationReply,
  classifyAssistantIntent,
  redactSensitivePatientText,
} from '@/features/chatbot/assistant-policy';

describe('Elite Care Assistant clinical safety & privacy guardrails', () => {
  it('routes English and Telugu emergency messages directly to emergency escalation', () => {
    expect(classifyAssistantIntent('My father has severe chest pain')).toBe(
      'emergency_escalation',
    );
    expect(classifyAssistantIntent('తీవ్ర ఛాతీ నొప్పి వస్తోంది')).toBe(
      'emergency_escalation',
    );

    const enReply = buildEmergencyEscalationReply('en');
    const teReply = buildEmergencyEscalationReply('te');
    expect(enReply).toContain('077998 10077');
    expect(enReply).toContain('112');
    expect(teReply).toContain('112');
  });

  it('refuses diagnosis, prescription, and lab interpretation requests', () => {
    expect(classifyAssistantIntent('Can you diagnose my fever and prescribe tablets?')).toBe(
      'out_of_scope_medical_advice',
    );
    const boundary = buildClinicalBoundaryReply('en');
    expect(boundary.toLowerCase()).toContain('cannot diagnose');
    expect(boundary).toContain('077998 10077');
  });

  it('redacts phone numbers, emails, and 12-digit identifiers before telemetry or AI', () => {
    const redacted = redactSensitivePatientText(
      'Call me at +91 9848012345 or email test@example.com ID 1234 5678 9012',
    );
    expect(redacted).not.toContain('9848012345');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).toContain('[REDACTED_ID]');
  });
});
