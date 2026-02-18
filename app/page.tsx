'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import AgentActivityPanel from '@/components/AgentActivityPanel'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FiHome, FiUserPlus, FiClock, FiSettings, FiChevronDown, FiChevronRight, FiSearch, FiFilter, FiDownload, FiCheckCircle, FiAlertTriangle, FiXCircle, FiEdit, FiMenu, FiX, FiFileText, FiShield, FiClipboard, FiActivity, FiArrowLeft, FiChevronUp, FiExternalLink, FiUsers, FiLoader } from 'react-icons/fi'

// ============================================================
// CONSTANTS
// ============================================================
const MANAGER_AGENT_ID = '6995dd62f77e037f6b9dfb79'
const ENROLLMENT_AGENT_ID = '6995dd72ac522f414618c8d0'

const STORAGE_KEY = 'provider_onboarding_cases'

const SPECIALTIES = [
  'Internal Medicine',
  'Family Medicine',
  'Cardiology',
  'Dermatology',
  'Emergency Medicine',
  'Endocrinology',
  'Gastroenterology',
  'General Surgery',
  'Geriatric Medicine',
  'Hematology',
  'Infectious Disease',
  'Nephrology',
  'Neurology',
  'Obstetrics & Gynecology',
  'Oncology',
  'Ophthalmology',
  'Orthopedic Surgery',
  'Otolaryngology',
  'Pathology',
  'Pediatrics',
  'Physical Medicine & Rehabilitation',
  'Plastic Surgery',
  'Psychiatry',
  'Pulmonology',
  'Radiology',
  'Rheumatology',
  'Urology',
  'Vascular Surgery',
]

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS',
  'KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY',
  'NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'
]

// ============================================================
// TYPES
// ============================================================
interface ProviderFormData {
  firstName: string
  lastName: string
  npi: string
  specialty: string
  taxonomyCode: string
  licenseNumber: string
  licenseState: string
  licenseExpiration: string
  deaNumber: string
  boardCertification: string
  practiceName: string
  streetAddress: string
  city: string
  state: string
  zip: string
  phone: string
  taxId: string
  insuranceCarrier: string
  policyNumber: string
  coverageAmount: string
  policyExpiration: string
}

interface DataValidation {
  status: string
  issues_found: number
  details: string
}

interface CredentialVerification {
  status: string
  verified_count: number
  flagged_count: number
  details: string
}

interface ComplianceAssessment {
  status: string
  compliance_score: number
  risk_level: string
  details: string
}

interface AssessmentResult {
  overall_recommendation: string
  readiness_score: number
  provider_name: string
  npi: string
  specialty: string
  executive_summary: string
  data_validation: DataValidation
  credential_verification: CredentialVerification
  compliance_assessment: ComplianceAssessment
  critical_issues: string[]
  action_items: string[]
  assessment_date: string
}

interface EnrollmentResult {
  enrollment_reference: string
  provider_name: string
  npi: string
  specialty: string
  enrollment_status: string
  effective_date: string
  document_summary: string
  validation_summary: string
  credential_summary: string
  compliance_summary: string
  conditions: string[]
  next_steps: string[]
}

interface OnboardingCase {
  id: string
  providerName: string
  npi: string
  specialty: string
  status: 'Pending' | 'In Review' | 'Enrolled' | 'Flagged' | 'Conditionally Enrolled' | 'Denied'
  submittedDate: string
  lastUpdated: string
  formData: ProviderFormData
  assessmentResult?: AssessmentResult
  enrollmentResult?: EnrollmentResult
  pdfUrl?: string
}

interface StatusMessage {
  type: 'success' | 'error' | 'info'
  text: string
}

// ============================================================
// HELPERS
// ============================================================
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'Enrolled': return 'bg-green-100 text-green-800 border-green-300'
    case 'Conditionally Enrolled': return 'bg-amber-100 text-amber-800 border-amber-300'
    case 'In Review': return 'bg-blue-100 text-blue-800 border-blue-300'
    case 'Flagged': return 'bg-red-100 text-red-800 border-red-300'
    case 'Denied': return 'bg-red-100 text-red-800 border-red-300'
    default: return 'bg-secondary text-secondary-foreground border-border'
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case 'Enrolled': return <FiCheckCircle className="w-3.5 h-3.5" />
    case 'Conditionally Enrolled': return <FiAlertTriangle className="w-3.5 h-3.5" />
    case 'In Review': return <FiActivity className="w-3.5 h-3.5" />
    case 'Flagged': return <FiXCircle className="w-3.5 h-3.5" />
    case 'Denied': return <FiXCircle className="w-3.5 h-3.5" />
    default: return <FiClock className="w-3.5 h-3.5" />
  }
}

function getRecommendationStyle(rec: string): { bg: string; text: string; border: string } {
  const upper = (rec ?? '').toUpperCase()
  if (upper.includes('APPROVE') && !upper.includes('CONDITIONAL')) {
    return { bg: 'bg-green-50', text: 'text-green-800', border: 'border-green-300' }
  }
  if (upper.includes('CONDITIONAL')) {
    return { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-300' }
  }
  return { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-300' }
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'text-green-700'
  if (score >= 60) return 'text-amber-700'
  return 'text-red-700'
}

function getProgressColor(score: number): string {
  if (score >= 80) return '[&>div]:bg-green-600'
  if (score >= 60) return '[&>div]:bg-amber-500'
  return '[&>div]:bg-red-500'
}

const emptyForm: ProviderFormData = {
  firstName: '', lastName: '', npi: '', specialty: '', taxonomyCode: '',
  licenseNumber: '', licenseState: '', licenseExpiration: '', deaNumber: '', boardCertification: '',
  practiceName: '', streetAddress: '', city: '', state: '', zip: '', phone: '', taxId: '',
  insuranceCarrier: '', policyNumber: '', coverageAmount: '', policyExpiration: '',
}

const sampleForm: ProviderFormData = {
  firstName: 'Sarah', lastName: 'Mitchell', npi: '1234567890', specialty: 'Cardiology',
  taxonomyCode: '207RC0000X', licenseNumber: 'MD-2024-45678', licenseState: 'CA',
  licenseExpiration: '2026-12-31', deaNumber: 'AM1234563', boardCertification: 'ABIM Board Certified',
  practiceName: 'Heart & Vascular Associates', streetAddress: '1200 Medical Center Dr, Suite 400',
  city: 'San Francisco', state: 'CA', zip: '94102', phone: '(415) 555-0198',
  taxId: '94-1234567', insuranceCarrier: 'NORCAL Mutual Insurance',
  policyNumber: 'MPL-2024-789012', coverageAmount: '$1,000,000 / $3,000,000',
  policyExpiration: '2025-06-30',
}

const sampleAssessment: AssessmentResult = {
  overall_recommendation: 'CONDITIONAL',
  readiness_score: 78,
  provider_name: 'Dr. Sarah Mitchell',
  npi: '1234567890',
  specialty: 'Cardiology',
  executive_summary: 'Provider meets most enrollment criteria with two conditions requiring resolution. Data validation passed with minor formatting issues. All primary credentials verified. Compliance assessment indicates moderate risk due to pending board recertification deadline. Recommend conditional enrollment with 60-day remediation window.',
  data_validation: {
    status: 'PASS_WITH_WARNINGS',
    issues_found: 2,
    details: 'All required fields submitted. Tax ID format verified. Two minor issues: (1) Practice phone number missing area code parentheses in secondary listing, (2) Taxonomy code version may need updating to latest CMS release.',
  },
  credential_verification: {
    status: 'VERIFIED',
    verified_count: 5,
    flagged_count: 1,
    details: 'NPI verified against NPPES registry. State medical license active through 2026. DEA registration valid. Board certification confirmed with ABIM. One flag: Malpractice insurance policy expiring within 6 months -- renewal documentation recommended.',
  },
  compliance_assessment: {
    status: 'CONDITIONALLY_COMPLIANT',
    compliance_score: 82,
    risk_level: 'MEDIUM',
    details: 'Provider meets network adequacy requirements for cardiology in San Francisco service area. Specialty credentialing requirements satisfied. CAQH profile current. Two compliance conditions: (1) Malpractice coverage renewal must be submitted before policy expiration, (2) Board recertification documentation needed by Q1 next year.',
  },
  critical_issues: [
    'Malpractice insurance policy expires in less than 6 months -- renewal proof required',
  ],
  action_items: [
    'Submit malpractice insurance renewal documentation within 30 days',
    'Provide updated board recertification timeline or completion certificate',
    'Update practice phone number formatting in secondary contact listing',
    'Verify taxonomy code against latest CMS release and update if necessary',
  ],
  assessment_date: '2025-02-18',
}

const sampleCases: OnboardingCase[] = [
  {
    id: 'sample1',
    providerName: 'Dr. Sarah Mitchell',
    npi: '1234567890',
    specialty: 'Cardiology',
    status: 'Conditionally Enrolled',
    submittedDate: '2025-02-10',
    lastUpdated: '2025-02-15',
    formData: sampleForm,
    assessmentResult: sampleAssessment,
  },
  {
    id: 'sample2',
    providerName: 'Dr. James Peterson',
    npi: '9876543210',
    specialty: 'Orthopedic Surgery',
    status: 'Enrolled',
    submittedDate: '2025-01-22',
    lastUpdated: '2025-02-01',
    formData: { ...sampleForm, firstName: 'James', lastName: 'Peterson', npi: '9876543210', specialty: 'Orthopedic Surgery' },
  },
  {
    id: 'sample3',
    providerName: 'Dr. Maria Chen',
    npi: '5678901234',
    specialty: 'Pediatrics',
    status: 'In Review',
    submittedDate: '2025-02-16',
    lastUpdated: '2025-02-17',
    formData: { ...sampleForm, firstName: 'Maria', lastName: 'Chen', npi: '5678901234', specialty: 'Pediatrics' },
  },
  {
    id: 'sample4',
    providerName: 'Dr. Robert Nguyen',
    npi: '1122334455',
    specialty: 'Psychiatry',
    status: 'Flagged',
    submittedDate: '2025-02-05',
    lastUpdated: '2025-02-12',
    formData: { ...sampleForm, firstName: 'Robert', lastName: 'Nguyen', npi: '1122334455', specialty: 'Psychiatry' },
  },
  {
    id: 'sample5',
    providerName: 'Dr. Emily Rodriguez',
    npi: '6677889900',
    specialty: 'Dermatology',
    status: 'Pending',
    submittedDate: '2025-02-17',
    lastUpdated: '2025-02-17',
    formData: { ...sampleForm, firstName: 'Emily', lastName: 'Rodriguez', npi: '6677889900', specialty: 'Dermatology' },
  },
]

// ============================================================
// SIDEBAR COMPONENT
// ============================================================
function Sidebar({
  currentScreen,
  setCurrentScreen,
  collapsed,
  setCollapsed,
}: {
  currentScreen: string
  setCurrentScreen: (s: string) => void
  collapsed: boolean
  setCollapsed: (c: boolean) => void
}) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: FiHome },
    { id: 'onboarding', label: 'New Onboarding', icon: FiUserPlus },
    { id: 'history', label: 'Case History', icon: FiClock },
    { id: 'settings', label: 'Settings', icon: FiSettings },
  ]

  return (
    <div className={`flex flex-col bg-card border-r border-border/40 transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}>
      <div className="flex items-center justify-between p-4 border-b border-border/30">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <FiShield className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-serif font-semibold text-sm tracking-wide text-foreground">Provider</h1>
              <p className="text-[10px] text-muted-foreground tracking-wider uppercase">Onboarding</p>
            </div>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
        >
          {collapsed ? <FiMenu className="w-4 h-4" /> : <FiX className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 p-2 space-y-1">
        {navItems.map((item) => {
          const isActive = currentScreen === item.id
          return (
            <button
              key={item.id}
              onClick={() => {
                if (item.id !== 'settings') setCurrentScreen(item.id)
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans transition-all duration-200 ${isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'} ${item.id === 'settings' ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={item.id === 'settings'}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span className="tracking-wide">{item.label}</span>}
            </button>
          )
        })}
      </nav>

      {!collapsed && (
        <div className="p-3 border-t border-border/30">
          <div className="text-[10px] text-muted-foreground tracking-wider uppercase mb-2 px-1">Agents</div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 px-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-[11px] text-muted-foreground truncate">Onboarding Manager</span>
            </div>
            <div className="flex items-center gap-2 px-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-[11px] text-muted-foreground truncate">Enrollment Finalizer</span>
            </div>
            <div className="flex items-center gap-2 px-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-[11px] text-muted-foreground truncate">Data Validator</span>
            </div>
            <div className="flex items-center gap-2 px-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-[11px] text-muted-foreground truncate">Credential Verifier</span>
            </div>
            <div className="flex items-center gap-2 px-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-[11px] text-muted-foreground truncate">Compliance Assessor</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// BREADCRUMBS
// ============================================================
function Breadcrumbs({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-4">
      {items.map((item, i) => (
        <React.Fragment key={i}>
          {i > 0 && <FiChevronRight className="w-3 h-3" />}
          {item.onClick ? (
            <button onClick={item.onClick} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">{item.label}</button>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </div>
  )
}

// ============================================================
// METRIC CARD
// ============================================================
function MetricCard({ label, value, icon: Icon, loading }: { label: string; value: number; icon: React.ComponentType<{className?: string}>; loading?: boolean }) {
  return (
    <Card className="bg-card border-border/30 shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-12" />
          </div>
        ) : (
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-sans tracking-wide uppercase mb-1">{label}</p>
              <p className="text-2xl font-serif font-semibold text-foreground font-mono">{value}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Icon className="w-4 h-4 text-primary" />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ============================================================
// STATUS BADGE COMPONENT
// ============================================================
function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(status)}`}>
      {getStatusIcon(status)}
      {status}
    </span>
  )
}

// ============================================================
// SCORE RING
// ============================================================
function ScoreRing({ score, size = 120 }: { score: number; size?: number }) {
  const radius = (size - 12) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference
  const colorClass = score >= 80 ? 'stroke-green-600' : score >= 60 ? 'stroke-amber-500' : 'stroke-red-500'

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={8} className="stroke-secondary" />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={8} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className={`${colorClass} transition-all duration-1000 ease-out`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-mono font-bold ${getScoreColor(score)}`}>{score}</span>
        <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Score</span>
      </div>
    </div>
  )
}

// ============================================================
// DASHBOARD SCREEN
// ============================================================
function DashboardScreen({
  cases,
  onNewOnboarding,
  onViewCase,
  sampleDataOn,
}: {
  cases: OnboardingCase[]
  onNewOnboarding: () => void
  onViewCase: (c: OnboardingCase) => void
  sampleDataOn: boolean
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortField, setSortField] = useState<'providerName' | 'submittedDate' | 'lastUpdated'>('lastUpdated')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const displayCases = sampleDataOn ? [...cases, ...sampleCases.filter(sc => !cases.some(c => c.id === sc.id))] : cases

  const totalCases = displayCases.length
  const pendingReview = displayCases.filter(c => c.status === 'Pending' || c.status === 'In Review').length
  const enrolledThisMonth = displayCases.filter(c => c.status === 'Enrolled' || c.status === 'Conditionally Enrolled').length
  const flagged = displayCases.filter(c => c.status === 'Flagged' || c.status === 'Denied').length

  const filtered = displayCases
    .filter(c => {
      const matchesSearch = !searchQuery || c.providerName.toLowerCase().includes(searchQuery.toLowerCase()) || c.npi.includes(searchQuery)
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter
      return matchesSearch && matchesStatus
    })
    .sort((a, b) => {
      const aVal = a[sortField] ?? ''
      const bVal = b[sortField] ?? ''
      if (sortDir === 'asc') return aVal < bVal ? -1 : 1
      return aVal > bVal ? -1 : 1
    })

  const handleSort = (field: 'providerName' | 'submittedDate' | 'lastUpdated') => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  const SortIndicator = ({ field }: { field: string }) => {
    if (sortField !== field) return null
    return sortDir === 'asc' ? <FiChevronUp className="w-3 h-3 ml-1 inline" /> : <FiChevronDown className="w-3 h-3 ml-1 inline" />
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Dashboard' }]} />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-serif font-semibold text-foreground tracking-wide">Provider Onboarding Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage and track provider enrollment cases</p>
        </div>
        <Button onClick={onNewOnboarding} className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground">
          <FiUserPlus className="w-4 h-4" />
          New Provider Onboarding
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Total Cases" value={totalCases} icon={FiUsers} />
        <MetricCard label="Pending Review" value={pendingReview} icon={FiClock} />
        <MetricCard label="Enrolled" value={enrolledThisMonth} icon={FiCheckCircle} />
        <MetricCard label="Flagged" value={flagged} icon={FiAlertTriangle} />
      </div>

      <Card className="bg-card border-border/30 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="font-serif text-base">Onboarding Cases</CardTitle>
            <div className="flex items-center gap-3">
              <div className="relative">
                <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search by name or NPI..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-8 text-sm w-56 bg-background"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-8 w-40 text-sm bg-background">
                  <div className="flex items-center gap-1.5">
                    <FiFilter className="w-3 h-3" />
                    <SelectValue placeholder="All statuses" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="In Review">In Review</SelectItem>
                  <SelectItem value="Enrolled">Enrolled</SelectItem>
                  <SelectItem value="Conditionally Enrolled">Conditionally Enrolled</SelectItem>
                  <SelectItem value="Flagged">Flagged</SelectItem>
                  <SelectItem value="Denied">Denied</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                <FiFileText className="w-7 h-7 text-muted-foreground" />
              </div>
              <h3 className="font-serif font-semibold text-foreground mb-1">No onboarding cases yet</h3>
              <p className="text-sm text-muted-foreground mb-4 max-w-sm">Start by adding a new provider to begin the onboarding assessment process.</p>
              <Button onClick={onNewOnboarding} variant="outline" className="gap-2">
                <FiUserPlus className="w-4 h-4" />
                Add New Provider
              </Button>
            </div>
          ) : (
            <ScrollArea className="max-h-[420px]">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/50">
                    <TableHead className="text-xs font-sans uppercase tracking-wider cursor-pointer select-none" onClick={() => handleSort('providerName')}>
                      Provider Name <SortIndicator field="providerName" />
                    </TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">NPI</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Specialty</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider cursor-pointer select-none" onClick={() => handleSort('submittedDate')}>
                      Submitted <SortIndicator field="submittedDate" />
                    </TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider cursor-pointer select-none" onClick={() => handleSort('lastUpdated')}>
                      Last Updated <SortIndicator field="lastUpdated" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id} className="cursor-pointer hover:bg-secondary/40 transition-colors" onClick={() => onViewCase(c)}>
                      <TableCell className="font-medium text-sm">{c.providerName}</TableCell>
                      <TableCell className="font-mono text-sm">{c.npi}</TableCell>
                      <TableCell className="text-sm">{c.specialty}</TableCell>
                      <TableCell><StatusBadge status={c.status} /></TableCell>
                      <TableCell className="text-sm text-muted-foreground font-mono">{c.submittedDate}</TableCell>
                      <TableCell className="text-sm text-muted-foreground font-mono">{c.lastUpdated}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// ONBOARDING FORM SCREEN
// ============================================================
function OnboardingFormScreen({
  formData,
  setFormData,
  onRunAssessment,
  onBack,
  loading,
  processingProgress,
  statusMessage,
  errors,
}: {
  formData: ProviderFormData
  setFormData: React.Dispatch<React.SetStateAction<ProviderFormData>>
  onRunAssessment: () => void
  onBack: () => void
  loading: boolean
  processingProgress: number
  statusMessage: StatusMessage | null
  errors: Record<string, string>
}) {
  const updateField = (field: keyof ProviderFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const FormField = ({ id, label, value, placeholder, required, type, error, mono }: { id: keyof ProviderFormData; label: string; value: string; placeholder: string; required?: boolean; type?: string; error?: string; mono?: boolean }) => (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-sans font-medium text-foreground tracking-wide">
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      <Input
        id={id}
        type={type ?? 'text'}
        value={value}
        placeholder={placeholder}
        onChange={(e) => updateField(id, e.target.value)}
        className={`bg-background h-9 text-sm ${mono ? 'font-mono' : ''} ${error ? 'border-destructive' : ''}`}
        disabled={loading}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[
        { label: 'Dashboard', onClick: onBack },
        { label: 'New Provider Onboarding' },
      ]} />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-serif font-semibold text-foreground tracking-wide">Provider Onboarding Form</h2>
          <p className="text-sm text-muted-foreground mt-1">Enter provider details for onboarding assessment</p>
        </div>
        <Button variant="outline" onClick={onBack} className="gap-2" disabled={loading}>
          <FiArrowLeft className="w-4 h-4" />
          Back
        </Button>
      </div>

      {statusMessage && (
        <div className={`p-4 rounded-lg border text-sm ${statusMessage.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : statusMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-blue-50 border-blue-200 text-blue-800'}`}>
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' && <FiCheckCircle className="w-4 h-4" />}
            {statusMessage.type === 'error' && <FiXCircle className="w-4 h-4" />}
            {statusMessage.type === 'info' && <FiActivity className="w-4 h-4" />}
            {statusMessage.text}
          </div>
        </div>
      )}

      {loading && (
        <Card className="bg-card border-border/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-3">
              <FiLoader className="w-4 h-4 animate-spin text-primary" />
              <span className="text-sm font-medium text-foreground">Validating provider data...</span>
            </div>
            <Progress value={processingProgress} className={`h-2 ${getProgressColor(processingProgress)}`} />
            <p className="text-xs text-muted-foreground mt-2">Running data validation, credential verification, and compliance assessment</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border/30 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm flex items-center gap-2">
              <FiUsers className="w-4 h-4 text-primary" />
              Provider Identity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField id="firstName" label="First Name" value={formData.firstName} placeholder="Sarah" required error={errors.firstName} />
              <FormField id="lastName" label="Last Name" value={formData.lastName} placeholder="Mitchell" required error={errors.lastName} />
            </div>
            <FormField id="npi" label="NPI Number" value={formData.npi} placeholder="1234567890" required mono error={errors.npi} />
            <div className="space-y-1.5">
              <Label className="text-xs font-sans font-medium text-foreground tracking-wide">
                Specialty <span className="text-destructive">*</span>
              </Label>
              <Select value={formData.specialty} onValueChange={(v) => updateField('specialty', v)} disabled={loading}>
                <SelectTrigger className={`bg-background h-9 text-sm ${errors.specialty ? 'border-destructive' : ''}`}>
                  <SelectValue placeholder="Select specialty..." />
                </SelectTrigger>
                <SelectContent>
                  {SPECIALTIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.specialty && <p className="text-xs text-destructive">{errors.specialty}</p>}
            </div>
            <FormField id="taxonomyCode" label="Taxonomy Code" value={formData.taxonomyCode} placeholder="207RC0000X" mono />
          </CardContent>
        </Card>

        <Card className="bg-card border-border/30 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm flex items-center gap-2">
              <FiShield className="w-4 h-4 text-primary" />
              Licensing
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField id="licenseNumber" label="State License Number" value={formData.licenseNumber} placeholder="MD-2024-45678" required mono error={errors.licenseNumber} />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-sans font-medium text-foreground tracking-wide">
                  License State <span className="text-destructive">*</span>
                </Label>
                <Select value={formData.licenseState} onValueChange={(v) => updateField('licenseState', v)} disabled={loading}>
                  <SelectTrigger className={`bg-background h-9 text-sm ${errors.licenseState ? 'border-destructive' : ''}`}>
                    <SelectValue placeholder="State" />
                  </SelectTrigger>
                  <SelectContent>
                    {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                {errors.licenseState && <p className="text-xs text-destructive">{errors.licenseState}</p>}
              </div>
              <FormField id="licenseExpiration" label="License Expiration" value={formData.licenseExpiration} placeholder="2026-12-31" type="date" required error={errors.licenseExpiration} />
            </div>
            <FormField id="deaNumber" label="DEA Registration Number" value={formData.deaNumber} placeholder="AM1234563" mono />
            <FormField id="boardCertification" label="Board Certification" value={formData.boardCertification} placeholder="ABIM Board Certified" />
          </CardContent>
        </Card>

        <Card className="bg-card border-border/30 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm flex items-center gap-2">
              <FiClipboard className="w-4 h-4 text-primary" />
              Practice Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField id="practiceName" label="Practice Name" value={formData.practiceName} placeholder="Heart & Vascular Associates" required error={errors.practiceName} />
            <FormField id="streetAddress" label="Street Address" value={formData.streetAddress} placeholder="1200 Medical Center Dr, Suite 400" required error={errors.streetAddress} />
            <div className="grid grid-cols-3 gap-3">
              <FormField id="city" label="City" value={formData.city} placeholder="San Francisco" required error={errors.city} />
              <div className="space-y-1.5">
                <Label className="text-xs font-sans font-medium text-foreground tracking-wide">
                  State <span className="text-destructive">*</span>
                </Label>
                <Select value={formData.state} onValueChange={(v) => updateField('state', v)} disabled={loading}>
                  <SelectTrigger className={`bg-background h-9 text-sm ${errors.state ? 'border-destructive' : ''}`}>
                    <SelectValue placeholder="ST" />
                  </SelectTrigger>
                  <SelectContent>
                    {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                {errors.state && <p className="text-xs text-destructive">{errors.state}</p>}
              </div>
              <FormField id="zip" label="ZIP" value={formData.zip} placeholder="94102" mono required error={errors.zip} />
            </div>
            <FormField id="phone" label="Phone Number" value={formData.phone} placeholder="(415) 555-0198" required error={errors.phone} />
            <FormField id="taxId" label="Tax ID" value={formData.taxId} placeholder="94-1234567" mono required error={errors.taxId} />
          </CardContent>
        </Card>

        <Card className="bg-card border-border/30 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-primary" />
              Insurance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField id="insuranceCarrier" label="Malpractice Insurance Carrier" value={formData.insuranceCarrier} placeholder="NORCAL Mutual Insurance" required error={errors.insuranceCarrier} />
            <FormField id="policyNumber" label="Policy Number" value={formData.policyNumber} placeholder="MPL-2024-789012" mono />
            <FormField id="coverageAmount" label="Coverage Amount" value={formData.coverageAmount} placeholder="$1,000,000 / $3,000,000" />
            <FormField id="policyExpiration" label="Policy Expiration Date" value={formData.policyExpiration} placeholder="2025-06-30" type="date" />
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end pt-2">
        <Button onClick={onRunAssessment} disabled={loading} className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 h-10">
          {loading ? (
            <>
              <FiLoader className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <FiActivity className="w-4 h-4" />
              Run Onboarding Assessment
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

// ============================================================
// READINESS REPORT SCREEN
// ============================================================
function ReadinessReportScreen({
  assessment,
  formData,
  onEditReassess,
  onFinalize,
  onBack,
  loading,
  statusMessage,
  enrollmentResult,
  pdfUrl,
}: {
  assessment: AssessmentResult
  formData: ProviderFormData
  onEditReassess: () => void
  onFinalize: () => void
  onBack: () => void
  loading: boolean
  statusMessage: StatusMessage | null
  enrollmentResult: EnrollmentResult | null
  pdfUrl: string | null
}) {
  const [dataValOpen, setDataValOpen] = useState(true)
  const [credOpen, setCredOpen] = useState(true)
  const [compOpen, setCompOpen] = useState(true)
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({})

  const recStyle = getRecommendationStyle(assessment.overall_recommendation)
  const canFinalize = (assessment.overall_recommendation ?? '').toUpperCase().includes('APPROVE') || (assessment.overall_recommendation ?? '').toUpperCase().includes('CONDITIONAL')

  const criticalIssues = Array.isArray(assessment?.critical_issues) ? assessment.critical_issues : []
  const actionItems = Array.isArray(assessment?.action_items) ? assessment.action_items : []
  const dataVal = assessment?.data_validation ?? { status: 'N/A', issues_found: 0, details: '' }
  const credVer = assessment?.credential_verification ?? { status: 'N/A', verified_count: 0, flagged_count: 0, details: '' }
  const compAss = assessment?.compliance_assessment ?? { status: 'N/A', compliance_score: 0, risk_level: 'N/A', details: '' }

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[
        { label: 'Dashboard', onClick: onBack },
        { label: 'Onboarding Assessment' },
        { label: 'Readiness Report' },
      ]} />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-serif font-semibold text-foreground tracking-wide">Onboarding Readiness Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {assessment?.provider_name ?? 'Provider'} -- NPI: <span className="font-mono">{assessment?.npi ?? 'N/A'}</span> -- {assessment?.specialty ?? 'N/A'}
          </p>
        </div>
        <p className="text-xs text-muted-foreground font-mono">{assessment?.assessment_date ?? ''}</p>
      </div>

      {statusMessage && (
        <div className={`p-4 rounded-lg border text-sm ${statusMessage.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : statusMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-blue-50 border-blue-200 text-blue-800'}`}>
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' && <FiCheckCircle className="w-4 h-4" />}
            {statusMessage.type === 'error' && <FiXCircle className="w-4 h-4" />}
            {statusMessage.type === 'info' && <FiActivity className="w-4 h-4" />}
            {statusMessage.text}
          </div>
        </div>
      )}

      {/* Enrollment Result Card */}
      {enrollmentResult && (
        <Card className="bg-green-50 border-green-300 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-base flex items-center gap-2 text-green-800">
              <FiCheckCircle className="w-5 h-5" />
              Enrollment Finalized
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-green-700 mb-0.5">Reference</p>
                <p className="text-sm font-mono font-medium text-green-900">{enrollmentResult?.enrollment_reference ?? 'N/A'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-green-700 mb-0.5">Status</p>
                <p className="text-sm font-medium text-green-900">{enrollmentResult?.enrollment_status ?? 'N/A'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-green-700 mb-0.5">Effective Date</p>
                <p className="text-sm font-mono text-green-900">{enrollmentResult?.effective_date ?? 'N/A'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-green-700 mb-0.5">Provider</p>
                <p className="text-sm text-green-900">{enrollmentResult?.provider_name ?? 'N/A'}</p>
              </div>
            </div>

            <Separator className="bg-green-200" />

            <div className="space-y-3">
              {enrollmentResult?.document_summary && (
                <div>
                  <p className="text-xs font-medium text-green-800 mb-1">Document Summary</p>
                  <div className="text-sm text-green-900">{renderMarkdown(enrollmentResult.document_summary)}</div>
                </div>
              )}
              {enrollmentResult?.validation_summary && (
                <div>
                  <p className="text-xs font-medium text-green-800 mb-1">Validation Summary</p>
                  <div className="text-sm text-green-900">{renderMarkdown(enrollmentResult.validation_summary)}</div>
                </div>
              )}
              {enrollmentResult?.credential_summary && (
                <div>
                  <p className="text-xs font-medium text-green-800 mb-1">Credential Summary</p>
                  <div className="text-sm text-green-900">{renderMarkdown(enrollmentResult.credential_summary)}</div>
                </div>
              )}
              {enrollmentResult?.compliance_summary && (
                <div>
                  <p className="text-xs font-medium text-green-800 mb-1">Compliance Summary</p>
                  <div className="text-sm text-green-900">{renderMarkdown(enrollmentResult.compliance_summary)}</div>
                </div>
              )}
            </div>

            {Array.isArray(enrollmentResult?.conditions) && enrollmentResult.conditions.length > 0 && (
              <div>
                <p className="text-xs font-medium text-green-800 mb-1">Conditions</p>
                <ul className="space-y-1">
                  {enrollmentResult.conditions.map((c, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-green-900">
                      <FiAlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-amber-600" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {Array.isArray(enrollmentResult?.next_steps) && enrollmentResult.next_steps.length > 0 && (
              <div>
                <p className="text-xs font-medium text-green-800 mb-1">Next Steps</p>
                <ul className="space-y-1">
                  {enrollmentResult.next_steps.map((ns, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-green-900">
                      <FiChevronRight className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                      {ns}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pdfUrl && (
              <div className="pt-2">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-green-800 hover:text-green-900 underline underline-offset-2">
                  <FiDownload className="w-4 h-4" />
                  Download Enrollment Document (PDF)
                  <FiExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Top Score + Recommendation Card */}
      <Card className={`${recStyle.bg} ${recStyle.border} border shadow-sm`}>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <ScoreRing score={assessment?.readiness_score ?? 0} />
            <div className="flex-1 text-center md:text-left">
              <div className="flex items-center gap-3 justify-center md:justify-start mb-2">
                <h3 className="font-serif text-lg font-semibold">Overall Recommendation</h3>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${recStyle.text} ${recStyle.border} ${recStyle.bg}`}>
                  {(assessment?.overall_recommendation ?? 'N/A').toUpperCase().includes('APPROVE') && !((assessment?.overall_recommendation ?? '').toUpperCase().includes('CONDITIONAL')) && <FiCheckCircle className="w-3.5 h-3.5 mr-1.5" />}
                  {(assessment?.overall_recommendation ?? '').toUpperCase().includes('CONDITIONAL') && <FiAlertTriangle className="w-3.5 h-3.5 mr-1.5" />}
                  {(assessment?.overall_recommendation ?? '').toUpperCase().includes('DENY') && <FiXCircle className="w-3.5 h-3.5 mr-1.5" />}
                  {assessment?.overall_recommendation ?? 'N/A'}
                </span>
              </div>
              <div className="text-sm text-foreground leading-relaxed">
                {renderMarkdown(assessment?.executive_summary ?? '')}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Collapsible Panels */}
      <div className="space-y-3">
        {/* Data Validation */}
        <Collapsible open={dataValOpen} onOpenChange={setDataValOpen}>
          <Card className="bg-card border-border/30 shadow-sm">
            <CollapsibleTrigger asChild>
              <button className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors rounded-t-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                    <FiClipboard className="w-4 h-4 text-blue-700" />
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-semibold text-foreground">Data Validation Results</h4>
                    <p className="text-xs text-muted-foreground">
                      Status: {dataVal.status} -- Issues found: <span className="font-mono">{dataVal.issues_found}</span>
                    </p>
                  </div>
                </div>
                {dataValOpen ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <Separator />
              <div className="p-4">
                <div className="flex items-center gap-4 mb-3">
                  <Badge variant="outline" className="font-mono text-xs">{dataVal.status}</Badge>
                  <span className="text-xs text-muted-foreground">Issues: <span className="font-mono">{dataVal.issues_found}</span></span>
                </div>
                <div className="text-sm text-foreground leading-relaxed">{renderMarkdown(dataVal.details)}</div>
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Credential Verification */}
        <Collapsible open={credOpen} onOpenChange={setCredOpen}>
          <Card className="bg-card border-border/30 shadow-sm">
            <CollapsibleTrigger asChild>
              <button className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors rounded-t-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                    <FiShield className="w-4 h-4 text-purple-700" />
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-semibold text-foreground">Credential Verification Results</h4>
                    <p className="text-xs text-muted-foreground">
                      Status: {credVer.status} -- Verified: <span className="font-mono">{credVer.verified_count}</span> -- Flagged: <span className="font-mono">{credVer.flagged_count}</span>
                    </p>
                  </div>
                </div>
                {credOpen ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <Separator />
              <div className="p-4">
                <div className="flex items-center gap-4 mb-3">
                  <Badge variant="outline" className="font-mono text-xs">{credVer.status}</Badge>
                  <span className="text-xs text-muted-foreground">Verified: <span className="font-mono">{credVer.verified_count}</span></span>
                  <span className="text-xs text-muted-foreground">Flagged: <span className="font-mono text-red-600">{credVer.flagged_count}</span></span>
                </div>
                <div className="text-sm text-foreground leading-relaxed">{renderMarkdown(credVer.details)}</div>
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Compliance Assessment */}
        <Collapsible open={compOpen} onOpenChange={setCompOpen}>
          <Card className="bg-card border-border/30 shadow-sm">
            <CollapsibleTrigger asChild>
              <button className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors rounded-t-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
                    <FiActivity className="w-4 h-4 text-amber-700" />
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-semibold text-foreground">Compliance Assessment Results</h4>
                    <p className="text-xs text-muted-foreground">
                      Status: {compAss.status} -- Score: <span className="font-mono">{compAss.compliance_score}</span> -- Risk: {compAss.risk_level}
                    </p>
                  </div>
                </div>
                {compOpen ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <Separator />
              <div className="p-4">
                <div className="flex items-center gap-4 mb-3">
                  <Badge variant="outline" className="font-mono text-xs">{compAss.status}</Badge>
                  <span className="text-xs text-muted-foreground">Score: <span className="font-mono">{compAss.compliance_score}</span></span>
                  <span className="text-xs text-muted-foreground">Risk Level: <span className="font-semibold">{compAss.risk_level}</span></span>
                </div>
                <div className="text-sm text-foreground leading-relaxed">{renderMarkdown(compAss.details)}</div>
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      </div>

      {/* Critical Issues */}
      {criticalIssues.length > 0 && (
        <Card className="bg-red-50 border-red-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm flex items-center gap-2 text-red-800">
              <FiXCircle className="w-4 h-4" />
              Critical Issues ({criticalIssues.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {criticalIssues.map((issue, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-red-800">
                  <Badge variant="destructive" className="text-[10px] px-1.5 py-0 mt-0.5 flex-shrink-0">CRITICAL</Badge>
                  {issue}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Action Items */}
      {actionItems.length > 0 && (
        <Card className="bg-card border-border/30 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm flex items-center gap-2">
              <FiEdit className="w-4 h-4 text-primary" />
              Action Items ({actionItems.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {actionItems.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <button
                    onClick={() => setCheckedItems(prev => ({ ...prev, [i]: !prev[i] }))}
                    className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${checkedItems[i] ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground/50'}`}
                  >
                    {checkedItems[i] && <FiCheckCircle className="w-3 h-3" />}
                  </button>
                  <span className={checkedItems[i] ? 'line-through text-muted-foreground' : 'text-foreground'}>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Action Bar */}
      {!enrollmentResult && (
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onEditReassess} disabled={loading} className="gap-2">
            <FiEdit className="w-4 h-4" />
            Edit & Re-assess
          </Button>
          <Button
            onClick={onFinalize}
            disabled={loading || !canFinalize}
            className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6"
          >
            {loading ? (
              <>
                <FiLoader className="w-4 h-4 animate-spin" />
                Finalizing...
              </>
            ) : (
              <>
                <FiCheckCircle className="w-4 h-4" />
                Finalize Enrollment
              </>
            )}
          </Button>
        </div>
      )}

      {!canFinalize && !enrollmentResult && (
        <div className="text-xs text-muted-foreground text-right">
          Finalization is only available for APPROVE or CONDITIONAL recommendations
        </div>
      )}
    </div>
  )
}

// ============================================================
// CASE HISTORY SCREEN
// ============================================================
function CaseHistoryScreen({
  cases,
  onViewCase,
  onBack,
  sampleDataOn,
}: {
  cases: OnboardingCase[]
  onViewCase: (c: OnboardingCase) => void
  onBack: () => void
  sampleDataOn: boolean
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [specialtyFilter, setSpecialtyFilter] = useState('all')

  const displayCases = sampleDataOn ? [...cases, ...sampleCases.filter(sc => !cases.some(c => c.id === sc.id))] : cases

  const filtered = displayCases.filter(c => {
    const matchesSearch = !searchQuery || c.providerName.toLowerCase().includes(searchQuery.toLowerCase()) || c.npi.includes(searchQuery)
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter
    const matchesSpecialty = specialtyFilter === 'all' || c.specialty === specialtyFilter
    return matchesSearch && matchesStatus && matchesSpecialty
  })

  const uniqueSpecialties = [...new Set(displayCases.map(c => c.specialty))].sort()

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[
        { label: 'Dashboard', onClick: onBack },
        { label: 'Case History' },
      ]} />

      <div>
        <h2 className="text-xl font-serif font-semibold text-foreground tracking-wide">Case History</h2>
        <p className="text-sm text-muted-foreground mt-1">View and manage all onboarding cases</p>
      </div>

      <Card className="bg-card border-border/30 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search by name or NPI..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-sm bg-background"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 w-44 text-sm bg-background">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="In Review">In Review</SelectItem>
                <SelectItem value="Enrolled">Enrolled</SelectItem>
                <SelectItem value="Conditionally Enrolled">Conditionally Enrolled</SelectItem>
                <SelectItem value="Flagged">Flagged</SelectItem>
                <SelectItem value="Denied">Denied</SelectItem>
              </SelectContent>
            </Select>
            <Select value={specialtyFilter} onValueChange={setSpecialtyFilter}>
              <SelectTrigger className="h-8 w-44 text-sm bg-background">
                <SelectValue placeholder="All specialties" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Specialties</SelectItem>
                {uniqueSpecialties.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FiClock className="w-10 h-10 text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground">No cases match your filters</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/50">
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Provider Name</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">NPI</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Specialty</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Submitted</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Last Updated</TableHead>
                    <TableHead className="text-xs font-sans uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id} className="hover:bg-secondary/40 transition-colors">
                      <TableCell className="font-medium text-sm">{c.providerName}</TableCell>
                      <TableCell className="font-mono text-sm">{c.npi}</TableCell>
                      <TableCell className="text-sm">{c.specialty}</TableCell>
                      <TableCell><StatusBadge status={c.status} /></TableCell>
                      <TableCell className="text-sm text-muted-foreground font-mono">{c.submittedDate}</TableCell>
                      <TableCell className="text-sm text-muted-foreground font-mono">{c.lastUpdated}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => onViewCase(c)} className="h-7 px-2 text-xs gap-1">
                            <FiFileText className="w-3 h-3" /> View
                          </Button>
                          {c.pdfUrl && (
                            <a href={c.pdfUrl} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1">
                                <FiDownload className="w-3 h-3" /> PDF
                              </Button>
                            </a>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// MAIN PAGE COMPONENT
// ============================================================
export default function Page() {
  // Navigation
  const [currentScreen, setCurrentScreen] = useState('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // Case data
  const [cases, setCases] = useState<OnboardingCase[]>([])
  const [selectedCase, setSelectedCase] = useState<OnboardingCase | null>(null)

  // Form
  const [formData, setFormData] = useState<ProviderFormData>({ ...emptyForm })
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  // Agent processing
  const [loading, setLoading] = useState(false)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Assessment / Enrollment results
  const [currentAssessment, setCurrentAssessment] = useState<AssessmentResult | null>(null)
  const [enrollmentResult, setEnrollmentResult] = useState<EnrollmentResult | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)

  // Agent activity monitoring
  const [sessionId, setSessionId] = useState<string>('')
  const agentEvents = useLyzrAgentEvents(sessionId)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  // Edit mode case id
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null)

  // Progress animation ref
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Load cases from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setCases(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save cases to localStorage
  const saveCases = useCallback((updatedCases: OnboardingCase[]) => {
    setCases(updatedCases)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedCases))
    } catch {
      // ignore
    }
  }, [])

  // Generate session id on mount
  useEffect(() => {
    setSessionId(generateId())
  }, [])

  // Form validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {}
    if (!formData.firstName.trim()) errs.firstName = 'Required'
    if (!formData.lastName.trim()) errs.lastName = 'Required'
    if (!formData.npi.trim()) errs.npi = 'Required'
    else if (!/^\d{10}$/.test(formData.npi.trim())) errs.npi = 'Must be 10 digits'
    if (!formData.specialty) errs.specialty = 'Required'
    if (!formData.licenseNumber.trim()) errs.licenseNumber = 'Required'
    if (!formData.licenseState) errs.licenseState = 'Required'
    if (!formData.licenseExpiration) errs.licenseExpiration = 'Required'
    if (!formData.practiceName.trim()) errs.practiceName = 'Required'
    if (!formData.streetAddress.trim()) errs.streetAddress = 'Required'
    if (!formData.city.trim()) errs.city = 'Required'
    if (!formData.state) errs.state = 'Required'
    if (!formData.zip.trim()) errs.zip = 'Required'
    if (!formData.phone.trim()) errs.phone = 'Required'
    if (!formData.taxId.trim()) errs.taxId = 'Required'
    else if (!/^\d{2}-\d{7}$/.test(formData.taxId.trim())) errs.taxId = 'Format: XX-XXXXXXX'
    if (!formData.insuranceCarrier.trim()) errs.insuranceCarrier = 'Required'

    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  // Animate progress
  const startProgressAnimation = () => {
    setProcessingProgress(0)
    let p = 0
    progressIntervalRef.current = setInterval(() => {
      p += Math.random() * 8 + 2
      if (p >= 90) p = 90
      setProcessingProgress(Math.round(p))
    }, 500)
  }

  const stopProgressAnimation = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current)
      progressIntervalRef.current = null
    }
    setProcessingProgress(100)
  }

  // Run Assessment
  const handleRunAssessment = async () => {
    if (!validateForm()) {
      setStatusMessage({ type: 'error', text: 'Please fix the validation errors above before proceeding.' })
      return
    }

    setStatusMessage({ type: 'info', text: 'Starting onboarding assessment...' })
    setLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    startProgressAnimation()

    const message = `Please perform a comprehensive onboarding assessment for the following provider:

Provider Information:
- Full Name: ${formData.firstName} ${formData.lastName}
- NPI: ${formData.npi}
- Specialty: ${formData.specialty}
- Taxonomy Code: ${formData.taxonomyCode || 'Not provided'}

Licensing:
- State License: ${formData.licenseNumber} (${formData.licenseState})
- License Expiration: ${formData.licenseExpiration}
- DEA Registration: ${formData.deaNumber || 'Not provided'}
- Board Certification: ${formData.boardCertification || 'Not provided'}

Practice Details:
- Practice Name: ${formData.practiceName}
- Address: ${formData.streetAddress}, ${formData.city}, ${formData.state} ${formData.zip}
- Phone: ${formData.phone}
- Tax ID: ${formData.taxId}

Insurance:
- Malpractice Carrier: ${formData.insuranceCarrier}
- Policy Number: ${formData.policyNumber || 'Not provided'}
- Coverage Amount: ${formData.coverageAmount || 'Not provided'}
- Policy Expiration: ${formData.policyExpiration || 'Not provided'}`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID, { session_id: sessionId })
      stopProgressAnimation()

      if (result.success) {
        const data = result?.response?.result
        const assessment: AssessmentResult = {
          overall_recommendation: data?.overall_recommendation ?? 'N/A',
          readiness_score: typeof data?.readiness_score === 'number' ? data.readiness_score : 0,
          provider_name: data?.provider_name ?? `${formData.firstName} ${formData.lastName}`,
          npi: data?.npi ?? formData.npi,
          specialty: data?.specialty ?? formData.specialty,
          executive_summary: data?.executive_summary ?? '',
          data_validation: {
            status: data?.data_validation?.status ?? 'N/A',
            issues_found: typeof data?.data_validation?.issues_found === 'number' ? data.data_validation.issues_found : 0,
            details: data?.data_validation?.details ?? '',
          },
          credential_verification: {
            status: data?.credential_verification?.status ?? 'N/A',
            verified_count: typeof data?.credential_verification?.verified_count === 'number' ? data.credential_verification.verified_count : 0,
            flagged_count: typeof data?.credential_verification?.flagged_count === 'number' ? data.credential_verification.flagged_count : 0,
            details: data?.credential_verification?.details ?? '',
          },
          compliance_assessment: {
            status: data?.compliance_assessment?.status ?? 'N/A',
            compliance_score: typeof data?.compliance_assessment?.compliance_score === 'number' ? data.compliance_assessment.compliance_score : 0,
            risk_level: data?.compliance_assessment?.risk_level ?? 'N/A',
            details: data?.compliance_assessment?.details ?? '',
          },
          critical_issues: Array.isArray(data?.critical_issues) ? data.critical_issues : [],
          action_items: Array.isArray(data?.action_items) ? data.action_items : [],
          assessment_date: data?.assessment_date ?? new Date().toISOString().slice(0, 10),
        }

        setCurrentAssessment(assessment)

        // Determine case status from recommendation
        let caseStatus: OnboardingCase['status'] = 'In Review'
        const recUpper = (assessment.overall_recommendation ?? '').toUpperCase()
        if (recUpper.includes('DENY')) caseStatus = 'Flagged'

        const now = new Date().toISOString().slice(0, 10)
        const caseId = editingCaseId ?? generateId()

        const newCase: OnboardingCase = {
          id: caseId,
          providerName: `Dr. ${formData.firstName} ${formData.lastName}`,
          npi: formData.npi,
          specialty: formData.specialty,
          status: caseStatus,
          submittedDate: now,
          lastUpdated: now,
          formData: { ...formData },
          assessmentResult: assessment,
        }

        if (editingCaseId) {
          const updated = cases.map(c => c.id === editingCaseId ? newCase : c)
          saveCases(updated)
        } else {
          saveCases([newCase, ...cases])
        }

        setEditingCaseId(caseId)
        setStatusMessage({ type: 'success', text: 'Assessment completed successfully!' })
        setCurrentScreen('report')
      } else {
        setStatusMessage({ type: 'error', text: `Assessment failed: ${result?.error ?? 'Unknown error'}. Please try again.` })
      }
    } catch (err) {
      stopProgressAnimation()
      setStatusMessage({ type: 'error', text: 'An unexpected error occurred. Please try again.' })
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  // Finalize Enrollment
  const handleFinalizeEnrollment = async () => {
    if (!currentAssessment) return

    setStatusMessage({ type: 'info', text: 'Finalizing enrollment...' })
    setLoading(true)
    setActiveAgentId(ENROLLMENT_AGENT_ID)

    const message = `Please finalize the provider enrollment based on the following assessment results:

Provider Information:
- Full Name: ${formData.firstName} ${formData.lastName}
- NPI: ${formData.npi}
- Specialty: ${formData.specialty}
- Practice Name: ${formData.practiceName}

Assessment Results:
- Overall Recommendation: ${currentAssessment.overall_recommendation}
- Readiness Score: ${currentAssessment.readiness_score}
- Executive Summary: ${currentAssessment.executive_summary}

Data Validation:
- Status: ${currentAssessment.data_validation?.status ?? 'N/A'}
- Issues Found: ${currentAssessment.data_validation?.issues_found ?? 0}
- Details: ${currentAssessment.data_validation?.details ?? 'N/A'}

Credential Verification:
- Status: ${currentAssessment.credential_verification?.status ?? 'N/A'}
- Verified: ${currentAssessment.credential_verification?.verified_count ?? 0}
- Flagged: ${currentAssessment.credential_verification?.flagged_count ?? 0}
- Details: ${currentAssessment.credential_verification?.details ?? 'N/A'}

Compliance Assessment:
- Status: ${currentAssessment.compliance_assessment?.status ?? 'N/A'}
- Score: ${currentAssessment.compliance_assessment?.compliance_score ?? 0}
- Risk Level: ${currentAssessment.compliance_assessment?.risk_level ?? 'N/A'}
- Details: ${currentAssessment.compliance_assessment?.details ?? 'N/A'}

Critical Issues: ${(Array.isArray(currentAssessment.critical_issues) ? currentAssessment.critical_issues : []).join('; ') || 'None'}
Action Items: ${(Array.isArray(currentAssessment.action_items) ? currentAssessment.action_items : []).join('; ') || 'None'}

Please generate the final enrollment document.`

    try {
      const result = await callAIAgent(message, ENROLLMENT_AGENT_ID, { session_id: sessionId })

      if (result.success) {
        const data = result?.response?.result
        const enrollment: EnrollmentResult = {
          enrollment_reference: data?.enrollment_reference ?? 'N/A',
          provider_name: data?.provider_name ?? `Dr. ${formData.firstName} ${formData.lastName}`,
          npi: data?.npi ?? formData.npi,
          specialty: data?.specialty ?? formData.specialty,
          enrollment_status: data?.enrollment_status ?? 'N/A',
          effective_date: data?.effective_date ?? new Date().toISOString().slice(0, 10),
          document_summary: data?.document_summary ?? '',
          validation_summary: data?.validation_summary ?? '',
          credential_summary: data?.credential_summary ?? '',
          compliance_summary: data?.compliance_summary ?? '',
          conditions: Array.isArray(data?.conditions) ? data.conditions : [],
          next_steps: Array.isArray(data?.next_steps) ? data.next_steps : [],
        }

        setEnrollmentResult(enrollment)

        // Check for PDF file output
        const fileOutputs = result?.module_outputs?.artifact_files
        let pdf: string | null = null
        if (Array.isArray(fileOutputs) && fileOutputs.length > 0) {
          pdf = fileOutputs[0]?.file_url ?? null
          setPdfUrl(pdf)
        }

        // Update case status
        let newStatus: OnboardingCase['status'] = 'Enrolled'
        const enrollStatus = (enrollment.enrollment_status ?? '').toUpperCase()
        if (enrollStatus.includes('CONDITIONAL')) newStatus = 'Conditionally Enrolled'
        else if (enrollStatus.includes('DENIED')) newStatus = 'Denied'

        if (editingCaseId) {
          const now = new Date().toISOString().slice(0, 10)
          const updated = cases.map(c =>
            c.id === editingCaseId
              ? { ...c, status: newStatus, lastUpdated: now, enrollmentResult: enrollment, pdfUrl: pdf ?? undefined } as OnboardingCase
              : c
          )
          saveCases(updated)
        }

        setStatusMessage({ type: 'success', text: `Enrollment finalized successfully! Reference: ${enrollment.enrollment_reference}` })
      } else {
        setStatusMessage({ type: 'error', text: `Enrollment finalization failed: ${result?.error ?? 'Unknown error'}. Please try again.` })
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: 'An unexpected error occurred during finalization. Please try again.' })
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  // Navigation handlers
  const handleNewOnboarding = () => {
    setFormData({ ...emptyForm })
    setFormErrors({})
    setCurrentAssessment(null)
    setEnrollmentResult(null)
    setPdfUrl(null)
    setStatusMessage(null)
    setEditingCaseId(null)
    setCurrentScreen('onboarding')
  }

  const handleViewCase = (c: OnboardingCase) => {
    setSelectedCase(c)
    setFormData(c.formData)
    setEditingCaseId(c.id)
    if (c.assessmentResult) {
      setCurrentAssessment(c.assessmentResult)
      setEnrollmentResult(c.enrollmentResult ?? null)
      setPdfUrl(c.pdfUrl ?? null)
      setStatusMessage(null)
      setCurrentScreen('report')
    } else {
      setCurrentAssessment(null)
      setEnrollmentResult(null)
      setPdfUrl(null)
      setStatusMessage(null)
      setCurrentScreen('onboarding')
    }
  }

  const handleEditReassess = () => {
    setCurrentAssessment(null)
    setEnrollmentResult(null)
    setPdfUrl(null)
    setStatusMessage(null)
    setCurrentScreen('onboarding')
  }

  const handleBackToDashboard = () => {
    setStatusMessage(null)
    setCurrentScreen('dashboard')
  }

  // Toggle sample data: populate form with sample data when sample mode turns on and currently on form
  const handleToggleSample = (on: boolean) => {
    setSampleDataOn(on)
    if (on && currentScreen === 'onboarding' && !editingCaseId) {
      setFormData({ ...sampleForm })
    }
    if (!on && currentScreen === 'onboarding' && !editingCaseId) {
      setFormData({ ...emptyForm })
    }
  }

  // Render current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case 'dashboard':
        return (
          <DashboardScreen
            cases={cases}
            onNewOnboarding={handleNewOnboarding}
            onViewCase={handleViewCase}
            sampleDataOn={sampleDataOn}
          />
        )
      case 'onboarding':
        return (
          <OnboardingFormScreen
            formData={formData}
            setFormData={setFormData}
            onRunAssessment={handleRunAssessment}
            onBack={handleBackToDashboard}
            loading={loading}
            processingProgress={processingProgress}
            statusMessage={statusMessage}
            errors={formErrors}
          />
        )
      case 'report':
        return currentAssessment ? (
          <ReadinessReportScreen
            assessment={currentAssessment}
            formData={formData}
            onEditReassess={handleEditReassess}
            onFinalize={handleFinalizeEnrollment}
            onBack={handleBackToDashboard}
            loading={loading}
            statusMessage={statusMessage}
            enrollmentResult={enrollmentResult}
            pdfUrl={pdfUrl}
          />
        ) : (
          <DashboardScreen
            cases={cases}
            onNewOnboarding={handleNewOnboarding}
            onViewCase={handleViewCase}
            sampleDataOn={sampleDataOn}
          />
        )
      case 'history':
        return (
          <CaseHistoryScreen
            cases={cases}
            onViewCase={handleViewCase}
            onBack={handleBackToDashboard}
            sampleDataOn={sampleDataOn}
          />
        )
      default:
        return (
          <DashboardScreen
            cases={cases}
            onNewOnboarding={handleNewOnboarding}
            onViewCase={handleViewCase}
            sampleDataOn={sampleDataOn}
          />
        )
    }
  }

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden" style={{ letterSpacing: '0.01em', lineHeight: '1.65' }}>
      {/* Sidebar */}
      <Sidebar
        currentScreen={currentScreen}
        setCurrentScreen={(s) => {
          setStatusMessage(null)
          setCurrentScreen(s)
        }}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-12 border-b border-border/30 bg-card flex items-center justify-between px-5 flex-shrink-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {activeAgentId === MANAGER_AGENT_ID && (
              <span className="flex items-center gap-1.5 text-primary">
                <FiLoader className="w-3 h-3 animate-spin" />
                <span className="font-medium">Onboarding Manager running...</span>
              </span>
            )}
            {activeAgentId === ENROLLMENT_AGENT_ID && (
              <span className="flex items-center gap-1.5 text-primary">
                <FiLoader className="w-3 h-3 animate-spin" />
                <span className="font-medium">Enrollment Finalizer running...</span>
              </span>
            )}
            {!activeAgentId && (
              <span>Provider Data Management System</span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={sampleDataOn}
                onCheckedChange={handleToggleSample}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowActivityPanel(!showActivityPanel)}
              className="h-7 px-2 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <FiActivity className="w-3.5 h-3.5" />
              Agent Activity
            </Button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex flex-1 overflow-hidden">
          <ScrollArea className="flex-1">
            <main className="p-6 max-w-6xl mx-auto">
              {renderScreen()}
            </main>
          </ScrollArea>

          {/* Agent Activity Panel */}
          {showActivityPanel && (
            <div className="w-80 border-l border-border/30 bg-card flex-shrink-0 overflow-hidden">
              <div className="flex items-center justify-between p-3 border-b border-border/30">
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Agent Activity</h3>
                <button
                  onClick={() => setShowActivityPanel(false)}
                  className="p-1 rounded hover:bg-secondary text-muted-foreground"
                >
                  <FiX className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-[calc(100%-48px)]">
                <AgentActivityPanel sessionId={sessionId} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
