import { z } from "zod";

export const SubComponentSchema = z.object({
  stepId: z.string().min(1),
  name: z.string().min(1),
  workflowDetail: z.string().min(1),
  techUsed: z.array(z.string()).min(1),
  csMechanic: z.string().optional().default(""),
  pageCitation: z.string().min(1),
});

export const ArchitecturalLayerSchema = z.object({
  layerName: z.string().min(1),
  roleSummary: z.string().min(1),
  pageCitation: z.string().min(1),
  technologies: z.array(z.string()).min(1),
  csPillarsInvolved: z
    .array(
      z.object({
        pillar: z.enum(["DSA", "DBMS", "OS", "Computer Networks", "Security"]),
        specificConcept: z.string().min(1),
        briefHow: z.string().min(1),
      })
    )
    .min(1),
  subComponents: z.array(SubComponentSchema).min(2).max(4),
  keyBottleneck: z.string().min(1),
});

export const BlueprintSchema = z.object({
  title: z.string().min(1),
  domainArchetype: z.enum([
    "AI_ML_LLM",
    "FULLSTACK_WEB_MOBILE",
    "CYBERSECURITY",
    "SYSTEMS_IOT",
  ]),
  problemStatement: z.string().min(1),
  techStack: z.array(z.string()).min(1),
  architectureFlow: z.string().min(1),
  architecturalLayers: z.array(ArchitecturalLayerSchema).min(3).max(5),
  extractedParametersOrFormulas: z.array(z.string()).default([]),
  explicitClaims: z
    .array(
      z.object({
        claim: z.string().min(1),
        pageCitation: z.string().min(1),
      })
    )
    .default([]),
  academicGaps: z.array(z.string()).default([]),
});

export const MechanismItemSchema = z.object({
  conceptOrStructure: z.string().min(1),
  howItWorksHere: z.string().min(1),
});

export const DomainAnalysisSchema = z.object({
  pillar: z.enum([
    "DSA (Data Structures & Algorithms)",
    "DBMS (Data Modeling, Storage & Pipelines)",
    "OS (Processes, Threads, Concurrency & Memory)",
    "Computer Networks (Protocols, I/O, Latency & APIs)",
    "Domain & Security Architecture",
  ]),
  whereUsed: z.string().min(1),
  mechanismsUsed: z.array(MechanismItemSchema).min(1),
  bottlenecksAndRisks: z.array(z.string()).min(1),
  architecturalImprovements: z.array(z.string()).min(1),
});

export const DualPillarAnalysisSchema = z.object({
  pillars: z.array(DomainAnalysisSchema).length(2),
});

export const RealityAuditItemSchema = z.object({
  claimedFeature: z.string().min(1),
  actualImplementation: z.string().min(1),
  severity: z.enum(["High", "Medium"]),
  professorProbe: z.string().min(1),
});

export const RealityAuditSchema = z.object({
  realityAudit: z.array(RealityAuditItemSchema).min(1).max(6),
});

export const QuestionItemSchema = z.object({
  id: z.string().min(1),
  csPillar: z.enum([
    "DBMS",
    "OS",
    "Computer Networks",
    "DSA",
    "Cross-Pillar",
    "Domain Tech",
    "Authorship Trap",
  ]),
  difficulty: z.enum(["Core CS", "Deep Architecture", "Failure Scenario"]),
  question: z.string().min(10),
  reportAnchor: z.string().min(3),
  idealAnswer: z.string().min(10),
  redFlagAnswer: z.string().min(10),
  followUpTrap: z.string().min(10),
  criticScore: z.number().int().min(1).max(10).optional(),
});

export const InquisitorOutputSchema = z.object({
  questions: z.array(QuestionItemSchema).min(10).max(12),
});

export const InquisitorRevisionSchema = z.object({
  questions: z.array(QuestionItemSchema).min(1).max(12),
});

export const InquisitorResponseSchema = InquisitorOutputSchema;

export const CriticAuditSchema = z.object({
  approved: z.boolean(),
  overallScore: z.number().min(1).max(10),
  rejectedQuestions: z
    .array(
      z.object({
        id: z.string().min(1),
        reason: z.string().min(1),
        missingPageVerification: z.boolean(),
      })
    )
    .default([]),
});
