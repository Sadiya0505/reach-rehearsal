import { useCallback, useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  CalibrationState,
  CampaignScenario,
  Draft,
  LogResultRequest,
  PersonaMix,
  SimulateResponse,
  StepId,
  Suggestion,
} from './types';
import { BLANK_DRAFT, KOLHAPUR_FOOD_RESCUE_DEMO } from './data/demoScenario';
import {
  getCalibration,
  logRealResult,
  resetCalibrationLocal,
  simulateCampaign,
} from './services/api';
import { createInitialCalibration } from './simulation/monteCarlo';
import { Header } from './components/Header';
import { Stepper } from './components/Stepper';
import { DraftStep } from './components/DraftStep';
import { AudienceStep } from './components/AudienceStep';
import { SimulateStep } from './components/SimulateStep';
import { CompareStep } from './components/CompareStep';
import { RealityCheckStep } from './components/RealityCheckStep';
import { Footer } from './components/Footer';

export function App() {
  const [step, setStep] = useState<StepId>('draft');
  const [campaignId, setCampaignId] = useState(KOLHAPUR_FOOD_RESCUE_DEMO.id);
  const [campaignTitle, setCampaignTitle] = useState(KOLHAPUR_FOOD_RESCUE_DEMO.title);
  const [organization, setOrganization] = useState(KOLHAPUR_FOOD_RESCUE_DEMO.organization);
  const [draftA, setDraftA] = useState<Draft>({ ...KOLHAPUR_FOOD_RESCUE_DEMO.draftA });
  const [draftB, setDraftB] = useState<Draft>({ ...KOLHAPUR_FOOD_RESCUE_DEMO.draftB });
  const [personaMix, setPersonaMix] = useState<PersonaMix>({
    ...KOLHAPUR_FOOD_RESCUE_DEMO.personaMix,
  });
  const [communitySize, setCommunitySize] = useState(KOLHAPUR_FOOD_RESCUE_DEMO.communitySize);

  const [calibration, setCalibration] = useState<CalibrationState>(createInitialCalibration);
  const [simulation, setSimulation] = useState<SimulateResponse | null>(null);
  const [isComputing, setIsComputing] = useState(false);

  const [demoBannerVisible, setDemoBannerVisible] = useState(false);
  const [autoAdvanceDemo, setAutoAdvanceDemo] = useState(false);

  // Hydrate saved calibration state on mount
  useEffect(() => {
    void getCalibration().then(setCalibration);
  }, []);

  const executeSimulation = useCallback(
    async (
      nextDraftA: Draft = draftA,
      nextDraftB: Draft = draftB,
      nextMix: PersonaMix = personaMix,
      nextSize: number = communitySize,
      nextCampaignId: string = campaignId,
      nextTitle: string = campaignTitle,
      navigateToSimulate = true
    ) => {
      if (navigateToSimulate) {
        setStep('simulate');
      }
      setIsComputing(true);
      // Let React paint loading state cleanly before running synchronous Monte Carlo fallback
      await new Promise((r) => window.setTimeout(r, 80));
      try {
        const res = await simulateCampaign({
          campaignId: nextCampaignId,
          campaignTitle: nextTitle,
          draftA: nextDraftA,
          draftB: nextDraftB,
          personaMix: nextMix,
          communitySize: nextSize,
          runs: 200,
        });
        setSimulation(res);
      } finally {
        setIsComputing(false);
      }
    },
    [draftA, draftB, personaMix, communitySize, campaignId, campaignTitle]
  );

  const handleUpdateDraft = (id: 'A' | 'B', patch: Partial<Draft>) => {
    if (id === 'A') setDraftA((prev) => ({ ...prev, ...patch }));
    else setDraftB((prev) => ({ ...prev, ...patch }));
  };

  const handleSwitchScenario = (sc: CampaignScenario) => {
    setCampaignId(sc.id);
    setCampaignTitle(sc.title);
    setOrganization(sc.organization);
    setDraftA({ ...sc.draftA });
    setDraftB({ ...sc.draftB });
    setPersonaMix({ ...sc.personaMix });
    setCommunitySize(sc.communitySize);
    setSimulation(null);
    setStep('draft');
  };

  /**
   * One-click "Load demo" loads the canonical Kolhapur Food Rescue scenario,
   * runs the animated 200-run simulation, and auto-advances straight to Compare
   * so judges see the full story in under 90 seconds.
   */
  const handleLoadDemo = async () => {
    const sc = KOLHAPUR_FOOD_RESCUE_DEMO;
    setCampaignId(sc.id);
    setCampaignTitle(sc.title);
    setOrganization(sc.organization);
    setDraftA({ ...sc.draftA });
    setDraftB({ ...sc.draftB });
    setPersonaMix({ ...sc.personaMix });
    setCommunitySize(sc.communitySize);
    setDemoBannerVisible(true);
    setAutoAdvanceDemo(true);
    await executeSimulation(sc.draftA, sc.draftB, sc.personaMix, sc.communitySize, sc.id, sc.title, true);
  };

  const handleResetBlank = () => {
    setCampaignId('custom-campaign');
    setCampaignTitle('New local campaign');
    setOrganization('Your NGO / Civic Group');
    setDraftA(BLANK_DRAFT('A'));
    setDraftB(BLANK_DRAFT('B'));
    setSimulation(null);
    setDemoBannerVisible(false);
    setAutoAdvanceDemo(false);
    setStep('draft');
  };

  const handleApplySuggestionAndRerun = async (id: 'A' | 'B', s: Suggestion) => {
    const nextA =
      id === 'A'
        ? {
            ...draftA,
            openingHook: s.proposedHook,
            ...(s.proposedCaption ? { caption: s.proposedCaption } : {}),
          }
        : draftA;
    const nextB =
      id === 'B'
        ? {
            ...draftB,
            openingHook: s.proposedHook,
            ...(s.proposedCaption ? { caption: s.proposedCaption } : {}),
          }
        : draftB;

    setDraftA(nextA);
    setDraftB(nextB);
    setAutoAdvanceDemo(false);
    await executeSimulation(nextA, nextB, personaMix, communitySize, campaignId, campaignTitle, true);
  };

  const handleLogResult = async (req: LogResultRequest) => {
    const { calibration: updated } = await logRealResult(req);
    setCalibration(updated);
  };

  const handleResetCalibration = () => {
    const fresh = resetCalibrationLocal();
    setCalibration(fresh);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas text-surface-ink">
      <Header
        calibration={calibration}
        demoActive={demoBannerVisible}
        onLoadDemo={() => void handleLoadDemo()}
        onResetBlank={handleResetBlank}
      />

      <Stepper
        currentStep={step}
        hasSimulation={Boolean(simulation)}
        onSelectStep={(nextStep) => {
          setAutoAdvanceDemo(false);
          setStep(nextStep);
        }}
      />

      {/* Subtle guided demo story bar */}
      {demoBannerVisible && (
        <div className="border-b border-civic-200 bg-civic-50/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-xs text-civic-900 sm:px-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-civic-700" aria-hidden="true" />
              <span>
                <strong>Demo loaded:</strong> Kolhapur food rescue NGO — Draft A opens with{' '}
                <em>meals awaiting pickup</em> vs. Draft B opening with{' '}
                <em>volunteer shift to fill</em> (same sign-up link).
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setDemoBannerVisible(false);
                setAutoAdvanceDemo(false);
              }}
              aria-label="Dismiss demo banner"
              className="rounded-md p-1 text-civic-700 hover:bg-civic-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {step === 'draft' && (
          <DraftStep
            campaignTitle={campaignTitle}
            organization={organization}
            draftA={draftA}
            draftB={draftB}
            onUpdateDraft={handleUpdateDraft}
            onSwitchScenario={handleSwitchScenario}
            onContinue={() => setStep('audience')}
          />
        )}

        {step === 'audience' && (
          <AudienceStep
            personaMix={personaMix}
            communitySize={communitySize}
            onChangeMix={setPersonaMix}
            onChangeCommunitySize={setCommunitySize}
            onBack={() => setStep('draft')}
            onRunSimulation={() => {
              setAutoAdvanceDemo(false);
              void executeSimulation();
            }}
          />
        )}

        {step === 'simulate' && (
          <SimulateStep
            simulation={simulation}
            isComputing={isComputing}
            autoAdvanceFromDemo={autoAdvanceDemo}
            onReplay={() => {
              setAutoAdvanceDemo(false);
              void executeSimulation();
            }}
            onBack={() => setStep('audience')}
            onContinueToCompare={() => {
              setAutoAdvanceDemo(false);
              setStep('compare');
            }}
          />
        )}

        {step === 'compare' && (
          <CompareStep
            simulation={simulation}
            onApplySuggestionAndRerun={(id, s) => void handleApplySuggestionAndRerun(id, s)}
            onEditDrafts={() => setStep('draft')}
            onGoToRealityCheck={() => setStep('reality_check')}
          />
        )}

        {step === 'reality_check' && (
          <RealityCheckStep
            campaignId={campaignId}
            simulation={simulation}
            calibration={calibration}
            onLogResult={handleLogResult}
            onRerunWithCalibration={() => {
              setAutoAdvanceDemo(false);
              void executeSimulation();
            }}
          />
        )}
      </main>

      <Footer
        hasLoggedResults={calibration.loggedCount > 0}
        onResetCalibration={handleResetCalibration}
      />
    </div>
  );
}

export default App;
