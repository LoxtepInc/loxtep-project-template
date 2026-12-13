/**
 * HubSpot Vocabulary Entries (Canonical Source)
 *
 * Community-contributable vocabulary data for HubSpot connector entities:
 * contacts, companies, deals, tickets, and products.
 *
 * This file is the canonical source of truth for HubSpot vocabulary data.
 * The runtime logic (types, registry, lookup) lives in platform-backend.
 *
 * A stored record is a HubSpot CRM v3 object:
 * { id: string, properties, createdAt, updatedAt, archived }.
 * id is the only required field. CRM attributes live on properties.
 */

import type {
  TransformationTemplate,
  VocabularyEntry,
  VocabularyFieldDefinition,
} from '../../vocabulary-types';

const SCHEMA_NS = 'https://schema.org/';

const ENVELOPE_FIELDS: VocabularyFieldDefinition[] = [
  {
    name: 'id',
    type: 'string',
    required: true,
    description: 'CRM v3 object id',
    canonical_property_uri: `${SCHEMA_NS}identifier`,
  },
  {
    name: 'properties',
    type: 'object',
    required: false,
    description: 'HubSpot CRM property bag',
    canonical_property_uri: null,
  },
  {
    name: 'createdAt',
    type: 'string',
    required: false,
    description: 'Record creation timestamp',
    canonical_property_uri: `${SCHEMA_NS}dateCreated`,
    format: 'date-time',
  },
  {
    name: 'updatedAt',
    type: 'string',
    required: false,
    description: 'Record update timestamp',
    canonical_property_uri: `${SCHEMA_NS}dateModified`,
    format: 'date-time',
  },
  {
    name: 'archived',
    type: 'boolean',
    required: false,
    description: 'Whether the record is archived',
    canonical_property_uri: null,
  },
];

function propertyField(
  name: string,
  description: string,
  options?: { type?: VocabularyFieldDefinition['type']; format?: string; canonical?: string | null }
): VocabularyFieldDefinition {
  const canonical = options?.canonical;
  return {
    name,
    type: options?.type ?? 'string',
    required: false,
    description,
    canonical_property_uri: canonical === undefined ? null : canonical,
    ...(options?.format ? { format: options.format } : {}),
    parent_path: 'properties',
  };
}

function crmSchema(
  propertySchemas: Record<string, Record<string, unknown>>
): Record<string, unknown> {
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', description: 'CRM v3 object id' },
      properties: {
        type: 'object',
        description: 'HubSpot CRM property bag',
        properties: propertySchemas,
      },
      createdAt: { type: 'string', format: 'date-time', description: 'Record creation timestamp' },
      updatedAt: { type: 'string', format: 'date-time', description: 'Record update timestamp' },
      archived: { type: 'boolean', description: 'Whether the record is archived' },
    },
  };
}

function idRule(entity: string): VocabularyEntry['validation_rules'] {
  return [
    {
      rule_id: `hubspot-${entity}-id-required`,
      description: 'CRM v3 id must be present',
      severity: 'warning',
      constraint: { required: ['id'] },
      target_fields: ['id'],
    },
  ];
}

/**
 * Lift `properties` to top-level keys, then rename those keys.
 * rename-field treats a dotted name as a nested path, so mappings stay top-level
 * (`properties_email`, not `properties.email`) and do not rename vid, companyId, or dealId.
 */
function crmTransform(options: {
  description: string;
  mappings: Record<string, string>;
  timestampFields: string[];
  selectFields: string[];
  sampleInput: Record<string, unknown>[];
  expectedOutput: Record<string, unknown>[];
}): TransformationTemplate {
  return {
    steps: [
      {
        order: 0,
        transform_type: 'flatten',
        operation_config: { separator: '_' },
        description: 'Lift properties to top-level keys so rename-field can map them',
      },
      {
        order: 1,
        transform_type: 'rename-field',
        operation_config: { mappings: options.mappings },
        description: options.description,
      },
      {
        order: 2,
        transform_type: 'format-timestamp',
        operation_config: {
          fields: options.timestampFields,
          input_format: 'ISO8601',
          output_format: 'ISO8601',
        },
        description: 'Normalize timestamps to ISO 8601',
      },
      {
        order: 3,
        transform_type: 'select-fields',
        operation_config: { fields: options.selectFields },
        description: 'Select mapped fields',
      },
    ],
    sample_input: options.sampleInput,
    expected_output: options.expectedOutput,
  };
}

function crmRecord(
  id: string,
  properties: Record<string, unknown>,
  createdAt: string,
  updatedAt: string
): Record<string, unknown> {
  return { id, properties, createdAt, updatedAt, archived: false };
}

// ─── Contacts ────────────────────────────────────────────────────────────────

const hubspotContacts: VocabularyEntry = {
  connector_type: 'hubspot',
  sync_entity: 'contacts',
  version: '1.1.0',
  last_verified: '2026-12-11T00:00:00.000Z',
  template_slug: 'hubspot',
  canonical_type_uri: `${SCHEMA_NS}Person`,
  confidence_override: 'curated',
  confidence_score: 0.85,
  description: 'HubSpot CRM v3 contacts. People are stored as id plus a properties bag.',
  json_schema: crmSchema({
    email: { type: 'string', format: 'email', description: 'Contact email address' },
    firstname: { type: 'string', description: 'Contact first name' },
    lastname: { type: 'string', description: 'Contact last name' },
    phone: { type: 'string', description: 'Contact phone number' },
    company: { type: 'string', description: 'Associated company name' },
    lifecyclestage: {
      type: 'string',
      description: 'Lifecycle stage (subscriber, lead, opportunity, customer)',
    },
    createdate: { type: 'string', format: 'date-time', description: 'Contact creation timestamp' },
    lastmodifieddate: {
      type: 'string',
      format: 'date-time',
      description: 'Last modification timestamp',
    },
  }),
  fields: [
    ...ENVELOPE_FIELDS.map((field) => ({ ...field })),
    propertyField('email', 'Contact email address', {
      format: 'email',
      canonical: `${SCHEMA_NS}email`,
    }),
    propertyField('firstname', 'Contact first name', { canonical: `${SCHEMA_NS}givenName` }),
    propertyField('lastname', 'Contact last name', { canonical: `${SCHEMA_NS}familyName` }),
    propertyField('phone', 'Contact phone number', { canonical: `${SCHEMA_NS}telephone` }),
    propertyField('company', 'Associated company name', { canonical: `${SCHEMA_NS}worksFor` }),
    propertyField('lifecyclestage', 'Lifecycle stage (subscriber, lead, opportunity, customer)'),
    propertyField('createdate', 'Contact creation timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}dateCreated`,
    }),
    propertyField('lastmodifieddate', 'Last modification timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}dateModified`,
    }),
  ],
  validation_rules: idRule('contacts'),
  transformation_template: crmTransform({
    description: 'Rename HubSpot contact properties to schema.org Person names',
    mappings: {
      properties_email: 'email',
      properties_firstname: 'givenName',
      properties_lastname: 'familyName',
      properties_phone: 'telephone',
      properties_company: 'worksFor',
      properties_lifecyclestage: 'lifecyclestage',
      properties_createdate: 'dateCreated',
      properties_lastmodifieddate: 'dateModified',
    },
    timestampFields: ['dateCreated', 'dateModified'],
    selectFields: [
      'id',
      'email',
      'givenName',
      'familyName',
      'telephone',
      'worksFor',
      'dateCreated',
      'dateModified',
      'lifecyclestage',
    ],
    sampleInput: [
      crmRecord(
        '101',
        {
          email: 'jane@acme.com',
          firstname: 'Jane',
          lastname: 'Doe',
          phone: '+15551234567',
          company: 'Acme Corp',
          lifecyclestage: 'customer',
          createdate: '2024-03-15T10:00:00.000Z',
          lastmodifieddate: '2025-01-10T14:30:00.000Z',
        },
        '2024-03-15T10:00:00.000Z',
        '2025-01-10T14:30:00.000Z'
      ),
      crmRecord(
        '102',
        {
          email: 'john@startup.io',
          firstname: 'John',
          lastname: 'Smith',
          phone: null,
          company: 'Startup Inc',
          lifecyclestage: 'lead',
          createdate: '2024-06-20T08:00:00.000Z',
          lastmodifieddate: '2025-01-11T09:15:00.000Z',
        },
        '2024-06-20T08:00:00.000Z',
        '2025-01-11T09:15:00.000Z'
      ),
      crmRecord(
        '103',
        {
          email: 'alex@bigco.com',
          firstname: 'Alex',
          lastname: 'Johnson',
          phone: '+44207946000',
          company: 'BigCo Ltd',
          lifecyclestage: 'subscriber',
          createdate: '2025-01-01T12:00:00.000Z',
          lastmodifieddate: '2025-01-12T16:45:00.000Z',
        },
        '2025-01-01T12:00:00.000Z',
        '2025-01-12T16:45:00.000Z'
      ),
    ],
    expectedOutput: [
      {
        id: '101',
        email: 'jane@acme.com',
        givenName: 'Jane',
        familyName: 'Doe',
        telephone: '+15551234567',
        worksFor: 'Acme Corp',
        dateCreated: '2024-03-15T10:00:00.000Z',
        dateModified: '2025-01-10T14:30:00.000Z',
        lifecyclestage: 'customer',
      },
      {
        id: '102',
        email: 'john@startup.io',
        givenName: 'John',
        familyName: 'Smith',
        telephone: null,
        worksFor: 'Startup Inc',
        dateCreated: '2024-06-20T08:00:00.000Z',
        dateModified: '2025-01-11T09:15:00.000Z',
        lifecyclestage: 'lead',
      },
      {
        id: '103',
        email: 'alex@bigco.com',
        givenName: 'Alex',
        familyName: 'Johnson',
        telephone: '+44207946000',
        worksFor: 'BigCo Ltd',
        dateCreated: '2025-01-01T12:00:00.000Z',
        dateModified: '2025-01-12T16:45:00.000Z',
        lifecyclestage: 'subscriber',
      },
    ],
  }),
  relationships: [
    {
      source_field: 'company',
      target_entity_type: 'companies',
      relationship_uri: `${SCHEMA_NS}worksFor`,
      cardinality: 'one-to-one',
    },
  ],
};

// ─── Companies ───────────────────────────────────────────────────────────────

const hubspotCompanies: VocabularyEntry = {
  connector_type: 'hubspot',
  sync_entity: 'companies',
  version: '1.1.0',
  last_verified: '2026-12-11T00:00:00.000Z',
  template_slug: 'hubspot',
  canonical_type_uri: `${SCHEMA_NS}Organization`,
  confidence_override: 'curated',
  confidence_score: 0.85,
  description: 'HubSpot CRM v3 companies. Organizations are stored as id plus a properties bag.',
  json_schema: crmSchema({
    name: { type: 'string', description: 'Company name' },
    domain: { type: 'string', description: 'Company website domain' },
    industry: { type: 'string', description: 'Industry classification' },
    phone: { type: 'string', description: 'Company phone number' },
    city: { type: 'string', description: 'City' },
    state: { type: 'string', description: 'State or region' },
    country: { type: 'string', description: 'Country' },
    createdate: { type: 'string', format: 'date-time', description: 'Company creation timestamp' },
  }),
  fields: [
    ...ENVELOPE_FIELDS.map((field) => ({ ...field })),
    propertyField('name', 'Company name', { canonical: `${SCHEMA_NS}name` }),
    propertyField('domain', 'Company website domain', { canonical: `${SCHEMA_NS}url` }),
    propertyField('industry', 'Industry classification'),
    propertyField('phone', 'Company phone number', { canonical: `${SCHEMA_NS}telephone` }),
    propertyField('city', 'City'),
    propertyField('state', 'State or region'),
    propertyField('country', 'Country'),
    propertyField('createdate', 'Company creation timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}dateCreated`,
    }),
  ],
  validation_rules: idRule('companies'),
  transformation_template: crmTransform({
    description: 'Rename HubSpot company properties to schema.org Organization names',
    mappings: {
      properties_name: 'name',
      properties_domain: 'url',
      properties_industry: 'industry',
      properties_phone: 'telephone',
      properties_city: 'city',
      properties_state: 'state',
      properties_country: 'country',
      properties_createdate: 'dateCreated',
    },
    timestampFields: ['dateCreated'],
    selectFields: ['id', 'name', 'url', 'industry', 'telephone', 'city', 'state', 'country', 'dateCreated'],
    sampleInput: [
      crmRecord(
        '201',
        {
          name: 'Acme Corp',
          domain: 'acme.com',
          industry: 'Technology',
          phone: '+15559876543',
          city: 'San Francisco',
          state: 'CA',
          country: 'US',
          createdate: '2023-06-01T09:00:00.000Z',
        },
        '2023-06-01T09:00:00.000Z',
        '2025-01-10T14:30:00.000Z'
      ),
      crmRecord(
        '202',
        {
          name: 'Startup Inc',
          domain: 'startup.io',
          industry: 'SaaS',
          phone: '+15551112222',
          city: 'Austin',
          state: 'TX',
          country: 'US',
          createdate: '2024-01-15T14:00:00.000Z',
        },
        '2024-01-15T14:00:00.000Z',
        '2025-01-11T09:15:00.000Z'
      ),
      crmRecord(
        '203',
        {
          name: 'BigCo Ltd',
          domain: 'bigco.com',
          industry: 'Finance',
          phone: '+44207946111',
          city: 'London',
          state: null,
          country: 'GB',
          createdate: '2024-09-10T11:30:00.000Z',
        },
        '2024-09-10T11:30:00.000Z',
        '2025-01-12T16:45:00.000Z'
      ),
    ],
    expectedOutput: [
      {
        id: '201',
        name: 'Acme Corp',
        url: 'acme.com',
        industry: 'Technology',
        telephone: '+15559876543',
        city: 'San Francisco',
        state: 'CA',
        country: 'US',
        dateCreated: '2023-06-01T09:00:00.000Z',
      },
      {
        id: '202',
        name: 'Startup Inc',
        url: 'startup.io',
        industry: 'SaaS',
        telephone: '+15551112222',
        city: 'Austin',
        state: 'TX',
        country: 'US',
        dateCreated: '2024-01-15T14:00:00.000Z',
      },
      {
        id: '203',
        name: 'BigCo Ltd',
        url: 'bigco.com',
        industry: 'Finance',
        telephone: '+44207946111',
        city: 'London',
        state: null,
        country: 'GB',
        dateCreated: '2024-09-10T11:30:00.000Z',
      },
    ],
  }),
  relationships: [],
};

// ─── Deals ───────────────────────────────────────────────────────────────────

const hubspotDeals: VocabularyEntry = {
  connector_type: 'hubspot',
  sync_entity: 'deals',
  version: '1.1.0',
  last_verified: '2026-12-11T00:00:00.000Z',
  template_slug: 'hubspot',
  canonical_type_uri: `${SCHEMA_NS}TradeAction`,
  confidence_override: 'curated',
  confidence_score: 0.85,
  description: 'HubSpot CRM v3 deals. Trade actions are stored as id plus a properties bag.',
  json_schema: crmSchema({
    dealname: { type: 'string', description: 'Deal name' },
    amount: { type: 'string', description: 'Deal amount' },
    dealstage: { type: 'string', description: 'Current deal stage' },
    pipeline: { type: 'string', description: 'Pipeline the deal belongs to' },
    closedate: { type: 'string', format: 'date-time', description: 'Expected close date' },
    createdate: { type: 'string', format: 'date-time', description: 'Deal creation timestamp' },
    hubspot_owner_id: { type: 'string', description: 'Owner user ID' },
  }),
  fields: [
    ...ENVELOPE_FIELDS.map((field) => ({ ...field })),
    propertyField('dealname', 'Deal name', { canonical: `${SCHEMA_NS}name` }),
    propertyField('amount', 'Deal amount', { canonical: `${SCHEMA_NS}price` }),
    propertyField('dealstage', 'Current deal stage', { canonical: `${SCHEMA_NS}actionStatus` }),
    propertyField('pipeline', 'Pipeline the deal belongs to'),
    propertyField('closedate', 'Expected close date', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}endTime`,
    }),
    propertyField('createdate', 'Deal creation timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}startTime`,
    }),
    propertyField('hubspot_owner_id', 'Owner user ID', { canonical: `${SCHEMA_NS}agent` }),
  ],
  validation_rules: idRule('deals'),
  transformation_template: crmTransform({
    description: 'Rename HubSpot deal properties to schema.org TradeAction names',
    mappings: {
      properties_dealname: 'name',
      properties_amount: 'price',
      properties_dealstage: 'actionStatus',
      properties_pipeline: 'pipeline',
      properties_closedate: 'endTime',
      properties_createdate: 'startTime',
      properties_hubspot_owner_id: 'agent',
    },
    timestampFields: ['startTime', 'endTime'],
    selectFields: ['id', 'name', 'price', 'actionStatus', 'pipeline', 'endTime', 'startTime', 'agent'],
    sampleInput: [
      crmRecord(
        '301',
        {
          dealname: 'Acme Enterprise License',
          amount: '50000',
          dealstage: 'closedwon',
          pipeline: 'default',
          closedate: '2025-01-15T00:00:00.000Z',
          createdate: '2024-10-01T09:00:00.000Z',
          hubspot_owner_id: 'owner-1',
        },
        '2024-10-01T09:00:00.000Z',
        '2025-01-15T00:00:00.000Z'
      ),
      crmRecord(
        '302',
        {
          dealname: 'Startup Pro Plan',
          amount: '12000',
          dealstage: 'qualifiedtobuy',
          pipeline: 'default',
          closedate: '2025-03-01T00:00:00.000Z',
          createdate: '2024-12-01T14:00:00.000Z',
          hubspot_owner_id: 'owner-2',
        },
        '2024-12-01T14:00:00.000Z',
        '2025-03-01T00:00:00.000Z'
      ),
      crmRecord(
        '303',
        {
          dealname: 'BigCo Custom Integration',
          amount: '85000',
          dealstage: 'presentationscheduled',
          pipeline: 'enterprise',
          closedate: '2025-06-15T00:00:00.000Z',
          createdate: '2025-01-05T11:30:00.000Z',
          hubspot_owner_id: 'owner-1',
        },
        '2025-01-05T11:30:00.000Z',
        '2025-06-15T00:00:00.000Z'
      ),
    ],
    expectedOutput: [
      {
        id: '301',
        name: 'Acme Enterprise License',
        price: '50000',
        actionStatus: 'closedwon',
        pipeline: 'default',
        endTime: '2025-01-15T00:00:00.000Z',
        startTime: '2024-10-01T09:00:00.000Z',
        agent: 'owner-1',
      },
      {
        id: '302',
        name: 'Startup Pro Plan',
        price: '12000',
        actionStatus: 'qualifiedtobuy',
        pipeline: 'default',
        endTime: '2025-03-01T00:00:00.000Z',
        startTime: '2024-12-01T14:00:00.000Z',
        agent: 'owner-2',
      },
      {
        id: '303',
        name: 'BigCo Custom Integration',
        price: '85000',
        actionStatus: 'presentationscheduled',
        pipeline: 'enterprise',
        endTime: '2025-06-15T00:00:00.000Z',
        startTime: '2025-01-05T11:30:00.000Z',
        agent: 'owner-1',
      },
    ],
  }),
  relationships: [],
};

// ─── Tickets ─────────────────────────────────────────────────────────────────

const hubspotTickets: VocabularyEntry = {
  connector_type: 'hubspot',
  sync_entity: 'tickets',
  version: '1.1.0',
  last_verified: '2026-12-11T00:00:00.000Z',
  template_slug: 'hubspot',
  canonical_type_uri: `${SCHEMA_NS}Thing`,
  confidence_override: 'curated',
  confidence_score: 0.85,
  description: 'HubSpot CRM v3 tickets. Support records are stored as id plus a properties bag.',
  json_schema: crmSchema({
    subject: { type: 'string', description: 'Ticket subject' },
    content: { type: 'string', description: 'Ticket body' },
    hs_pipeline: { type: 'string', description: 'Ticket pipeline' },
    hs_pipeline_stage: { type: 'string', description: 'Ticket pipeline stage' },
    hs_ticket_priority: { type: 'string', description: 'Ticket priority' },
    createdate: { type: 'string', format: 'date-time', description: 'Ticket creation timestamp' },
    hs_lastmodifieddate: {
      type: 'string',
      format: 'date-time',
      description: 'Last modification timestamp',
    },
  }),
  fields: [
    ...ENVELOPE_FIELDS.map((field) => ({ ...field })),
    propertyField('subject', 'Ticket subject', { canonical: `${SCHEMA_NS}name` }),
    propertyField('content', 'Ticket body', { canonical: `${SCHEMA_NS}description` }),
    propertyField('hs_pipeline', 'Ticket pipeline'),
    propertyField('hs_pipeline_stage', 'Ticket pipeline stage'),
    propertyField('hs_ticket_priority', 'Ticket priority'),
    propertyField('createdate', 'Ticket creation timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}dateCreated`,
    }),
    propertyField('hs_lastmodifieddate', 'Last modification timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}dateModified`,
    }),
  ],
  validation_rules: idRule('tickets'),
  transformation_template: crmTransform({
    description: 'Rename HubSpot ticket properties to schema.org Thing names',
    mappings: {
      properties_subject: 'name',
      properties_content: 'description',
      properties_hs_pipeline: 'hs_pipeline',
      properties_hs_pipeline_stage: 'hs_pipeline_stage',
      properties_hs_ticket_priority: 'hs_ticket_priority',
      properties_createdate: 'dateCreated',
      properties_hs_lastmodifieddate: 'dateModified',
    },
    timestampFields: ['dateCreated', 'dateModified'],
    selectFields: [
      'id',
      'name',
      'description',
      'hs_pipeline',
      'hs_pipeline_stage',
      'hs_ticket_priority',
      'dateCreated',
      'dateModified',
    ],
    sampleInput: [
      crmRecord(
        '401',
        {
          subject: 'Cannot export contacts',
          content: 'Export fails after 100 rows.',
          hs_pipeline: '0',
          hs_pipeline_stage: '1',
          hs_ticket_priority: 'HIGH',
          createdate: '2025-02-01T09:00:00.000Z',
          hs_lastmodifieddate: '2025-02-02T11:00:00.000Z',
        },
        '2025-02-01T09:00:00.000Z',
        '2025-02-02T11:00:00.000Z'
      ),
      crmRecord(
        '402',
        {
          subject: 'Billing question',
          content: null,
          hs_pipeline: '0',
          hs_pipeline_stage: '2',
          hs_ticket_priority: 'MEDIUM',
          createdate: '2025-03-04T15:30:00.000Z',
          hs_lastmodifieddate: '2025-03-05T08:45:00.000Z',
        },
        '2025-03-04T15:30:00.000Z',
        '2025-03-05T08:45:00.000Z'
      ),
      crmRecord(
        '403',
        {
          subject: 'Portal access',
          content: 'User cannot see the deals board.',
          hs_pipeline: '0',
          hs_pipeline_stage: '3',
          hs_ticket_priority: 'LOW',
          createdate: '2025-04-10T12:15:00.000Z',
          hs_lastmodifieddate: '2025-04-11T16:20:00.000Z',
        },
        '2025-04-10T12:15:00.000Z',
        '2025-04-11T16:20:00.000Z'
      ),
    ],
    expectedOutput: [
      {
        id: '401',
        name: 'Cannot export contacts',
        description: 'Export fails after 100 rows.',
        hs_pipeline: '0',
        hs_pipeline_stage: '1',
        hs_ticket_priority: 'HIGH',
        dateCreated: '2025-02-01T09:00:00.000Z',
        dateModified: '2025-02-02T11:00:00.000Z',
      },
      {
        id: '402',
        name: 'Billing question',
        description: null,
        hs_pipeline: '0',
        hs_pipeline_stage: '2',
        hs_ticket_priority: 'MEDIUM',
        dateCreated: '2025-03-04T15:30:00.000Z',
        dateModified: '2025-03-05T08:45:00.000Z',
      },
      {
        id: '403',
        name: 'Portal access',
        description: 'User cannot see the deals board.',
        hs_pipeline: '0',
        hs_pipeline_stage: '3',
        hs_ticket_priority: 'LOW',
        dateCreated: '2025-04-10T12:15:00.000Z',
        dateModified: '2025-04-11T16:20:00.000Z',
      },
    ],
  }),
  relationships: [],
};

// ─── Products ────────────────────────────────────────────────────────────────

const hubspotProducts: VocabularyEntry = {
  connector_type: 'hubspot',
  sync_entity: 'products',
  version: '1.1.0',
  last_verified: '2026-12-11T00:00:00.000Z',
  template_slug: 'hubspot',
  canonical_type_uri: `${SCHEMA_NS}Product`,
  confidence_override: 'curated',
  confidence_score: 0.85,
  description: 'HubSpot CRM v3 products. Products are stored as id plus a properties bag.',
  json_schema: crmSchema({
    name: { type: 'string', description: 'Product name' },
    description: { type: 'string', description: 'Product description' },
    price: { type: 'string', description: 'Product price' },
    hs_sku: { type: 'string', description: 'Stock keeping unit' },
    createdate: { type: 'string', format: 'date-time', description: 'Product creation timestamp' },
  }),
  fields: [
    ...ENVELOPE_FIELDS.map((field) => ({ ...field })),
    propertyField('name', 'Product name', { canonical: `${SCHEMA_NS}name` }),
    propertyField('description', 'Product description', { canonical: `${SCHEMA_NS}description` }),
    propertyField('price', 'Product price', { canonical: `${SCHEMA_NS}price` }),
    propertyField('hs_sku', 'Stock keeping unit', { canonical: `${SCHEMA_NS}sku` }),
    propertyField('createdate', 'Product creation timestamp', {
      format: 'date-time',
      canonical: `${SCHEMA_NS}dateCreated`,
    }),
  ],
  validation_rules: idRule('products'),
  transformation_template: crmTransform({
    description: 'Rename HubSpot product properties to schema.org Product names',
    mappings: {
      properties_name: 'name',
      properties_description: 'description',
      properties_price: 'price',
      properties_hs_sku: 'sku',
      properties_createdate: 'dateCreated',
    },
    timestampFields: ['dateCreated'],
    selectFields: ['id', 'name', 'description', 'price', 'sku', 'dateCreated'],
    sampleInput: [
      crmRecord(
        '501',
        {
          name: 'Enterprise License',
          description: 'Annual enterprise seat',
          price: '50000',
          hs_sku: 'ENT-001',
          createdate: '2024-01-01T00:00:00.000Z',
        },
        '2024-01-01T00:00:00.000Z',
        '2025-01-10T14:30:00.000Z'
      ),
      crmRecord(
        '502',
        {
          name: 'Pro Plan',
          description: null,
          price: '12000',
          hs_sku: 'PRO-010',
          createdate: '2024-06-01T00:00:00.000Z',
        },
        '2024-06-01T00:00:00.000Z',
        '2025-01-11T09:15:00.000Z'
      ),
      crmRecord(
        '503',
        {
          name: 'Custom Integration',
          description: 'One-time implementation',
          price: '85000',
          hs_sku: 'SVC-200',
          createdate: '2025-01-05T11:30:00.000Z',
        },
        '2025-01-05T11:30:00.000Z',
        '2025-01-12T16:45:00.000Z'
      ),
    ],
    expectedOutput: [
      {
        id: '501',
        name: 'Enterprise License',
        description: 'Annual enterprise seat',
        price: '50000',
        sku: 'ENT-001',
        dateCreated: '2024-01-01T00:00:00.000Z',
      },
      {
        id: '502',
        name: 'Pro Plan',
        description: null,
        price: '12000',
        sku: 'PRO-010',
        dateCreated: '2024-06-01T00:00:00.000Z',
      },
      {
        id: '503',
        name: 'Custom Integration',
        description: 'One-time implementation',
        price: '85000',
        sku: 'SVC-200',
        dateCreated: '2025-01-05T11:30:00.000Z',
      },
    ],
  }),
  relationships: [],
};

// ─── Export ──────────────────────────────────────────────────────────────────

/** All HubSpot vocabulary entries (community-contributable data) */
export const HUBSPOT_ENTRIES: VocabularyEntry[] = [
  hubspotContacts,
  hubspotCompanies,
  hubspotDeals,
  hubspotTickets,
  hubspotProducts,
];
