import React, { useState, useEffect } from 'react';
import { FormData } from '../types/form';
import { formConfig, findStepById, getFirstStep } from '../formConfig';
import ResultsPage from './ResultsPage';
import { Loader } from 'lucide-react';

// sessionStorage key for form data
const FORM_DATA_STORAGE_KEY = 'prevent-quiz-responses';
const URL_PARAMS_STORAGE_KEY = 'prevent-quiz-url-params';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Helper functions for sessionStorage
const saveFormDataToStorage = (data: FormData) => {
  try {
    sessionStorage.setItem(FORM_DATA_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('Failed to save form data to sessionStorage:', error);
  }
};

const loadFormDataFromStorage = (): FormData => {
  try {
    const stored = sessionStorage.getItem(FORM_DATA_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.warn('Failed to load form data from sessionStorage:', error);
    return {};
  }
};

const clearFormDataFromStorage = () => {
  try {
    sessionStorage.removeItem(FORM_DATA_STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to clear form data from sessionStorage:', error);
  }
};

const saveUrlParamsToStorage = (params: string) => {
  try {
    sessionStorage.setItem(URL_PARAMS_STORAGE_KEY, params);
  } catch (error) {
    console.warn('Failed to save URL params to sessionStorage:', error);
  }
};

const loadUrlParamsFromStorage = (): string => {
  try {
    return sessionStorage.getItem(URL_PARAMS_STORAGE_KEY) || '';
  } catch (error) {
    console.warn('Failed to load URL params from sessionStorage:', error);
    return '';
  }
};

export default function FormNavigation() {
  // State management
  const [formData, setFormData] = useState<FormData>(loadFormDataFromStorage());
  const [currentStepId, setCurrentStepId] = useState<string>(getFirstStep().id);
  const [history, setHistory] = useState<string[]>([]); // Track visited steps for back navigation
  const [isComplete, setIsComplete] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [fullPrice, setFullPrice] = useState<number | null>(null);
  const [matchedAmount, setMatchedAmount] = useState<number | null>(null);
  const [calculatedIncome, setCalculatedIncome] = useState<number | null>(null);
  const [urlParams, setUrlParams] = useState<string>(loadUrlParamsFromStorage());

  // Dynamic sub-flow state for hormone therapy
  const [isDynamicSubFlowActive, setIsDynamicSubFlowActive] = useState(false);
  const [dynamicMedicationQueue, setDynamicMedicationQueue] = useState<string[]>([]);
  const [currentDynamicMedication, setCurrentDynamicMedication] = useState<string | null>(null);
  const [dynamicSubStepIndex, setDynamicSubStepIndex] = useState(0); // 0: HT2, 1: HT3, 2: HT4
  const [dynamicHistory, setDynamicHistory] = useState<Array<{ medication: string, stepIndex: number }>>([]);

  // Development state
  const [showDevNavigation, setShowDevNavigation] = useState(false);

  // Capture URL parameters on mount
  useEffect(() => {
    const params = window.location.search;
    if (params) {
      setUrlParams(params);
      saveUrlParamsToStorage(params);
    }
  }, []);

  // Convert monetary values from cents to actual currency for JSON
  const convertMonetaryValuesToDecimal = (data: FormData): FormData => {
    const monetaryFields = [
      'mainIncomeAmount',
      'secondaryIncomeValue',
      'passiveIncomeValue',
      'otherIncomeValue',
      'monthlyExpenses',
      'totalDebtAmount',
      'averageInterestRate',
      'emergencyFundMonths',
      'monthlyInvestment',
      'totalInvested',
      'vehicleValue',
      'propertyValue',
      'vehicleInsurancePremium',
      'propertyInsurancePremium',
      'lifeInsurancePremium',
      'averageMonthlyInvestment'
    ];

    const convertedData = { ...data };

    monetaryFields.forEach(field => {
      if (field in convertedData && typeof convertedData[field] === 'number' && convertedData[field] > 0) {
        convertedData[field] = convertedData[field] / 100;
      }
    });

    return convertedData;
  };

  // Send form data to API
  const sendFormDataToWebhook = async (finalFormData: FormData) => {
    const submittedAt = new Date().toISOString();
    const convertedFormData = convertMonetaryValuesToDecimal(finalFormData);

    const payload = {
      email: convertedFormData.email || '',
      formData: convertedFormData,
      submittedAt
    };

    try {
      const response = await fetch(`${API_BASE_URL}/lead-capture/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      if (response.status === 201) {
        const responseData = await response.json();
        if (responseData.checkoutUrl) setCheckoutUrl(responseData.checkoutUrl);
        if (responseData.fullPrice !== undefined) setFullPrice(responseData.fullPrice);
        if (responseData.matchedAmount !== undefined) setMatchedAmount(responseData.matchedAmount);
        if (responseData.calculatedIncome !== undefined) setCalculatedIncome(responseData.calculatedIncome);
        setIsComplete(true);
      } else {
        console.error('Failed to submit form:', response.status);
        setSubmitError(true);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      setSubmitError(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get current step configuration
  const getCurrentStep = () => {
    if (isDynamicSubFlowActive) {
      const subSteps = ['ht2', 'ht3', 'ht4'];
      const stepId = subSteps[dynamicSubStepIndex];
      return findStepById(stepId);
    }
    return findStepById(currentStepId);
  };

  // Handle form submission from current step
  const handleContinue = (stepData: any) => {
    const currentStep = getCurrentStep();
    if (!currentStep) return;

    // Update form data with new step data
    const updatedFormData = { ...formData, ...stepData };
    setFormData(updatedFormData);
    saveFormDataToStorage(updatedFormData);

    if (isDynamicSubFlowActive) {
      // Handle dynamic sub-flow navigation
      handleDynamicSubFlowContinue(updatedFormData);
    } else {
      // Add current step to history before moving to next
      setHistory(prev => [...prev, currentStepId]);

      // Determine next step using the step's logic
      const nextStepId = currentStep.nextStepLogic(updatedFormData);

      if (nextStepId === 'start_ht_subflow') {
        // Initialize dynamic sub-flow
        startDynamicSubFlow(updatedFormData);
      } else if (nextStepId === null) {
        // Form is complete - submit and wait for 201
        setIsSubmitting(true);
        setSubmitError(false);
        sendFormDataToWebhook(updatedFormData);
      } else {
        // Navigate to next step
        const nextStep = findStepById(nextStepId);
        if (nextStep) {
          setCurrentStepId(nextStepId);
        } else {
          console.error(`Next step with ID "${nextStepId}" not found in form configuration`);
        }
      }
    }
  };

  // Handle dynamic sub-flow initialization
  const startDynamicSubFlow = (updatedFormData: FormData) => {
    const selectedMedications = updatedFormData.ht1Medications || [];
    if (selectedMedications.length > 0) {
      setIsDynamicSubFlowActive(true);
      setDynamicMedicationQueue([...selectedMedications]);
      setCurrentDynamicMedication(selectedMedications[0]);
      setDynamicSubStepIndex(0);
      setDynamicHistory([]);
    }
  };

  // Handle continue within dynamic sub-flow
  const handleDynamicSubFlowContinue = (updatedFormData: FormData) => {
    if (!currentDynamicMedication) return;

    // Merge medication data properly
    const existingMedData = formData.htMedications?.[currentDynamicMedication] || {};
    const newMedData = updatedFormData.htMedications?.[currentDynamicMedication] || {};
    const mergedFormData = {
      ...updatedFormData,
      htMedications: {
        ...updatedFormData.htMedications,
        [currentDynamicMedication]: {
          ...existingMedData,
          ...newMedData
        }
      }
    };
    setFormData(mergedFormData);
    saveFormDataToStorage(mergedFormData);

    // Add to dynamic history
    setDynamicHistory(prev => [...prev, { medication: currentDynamicMedication, stepIndex: dynamicSubStepIndex }]);

    // Move to next sub-step or next medication
    if (dynamicSubStepIndex < 2) { // Still have more sub-steps for current medication
      setDynamicSubStepIndex(dynamicSubStepIndex + 1);
    } else { // Finished all sub-steps for current medication
      const currentMedIndex = dynamicMedicationQueue.indexOf(currentDynamicMedication);
      if (currentMedIndex < dynamicMedicationQueue.length - 1) {
        // Move to next medication
        setCurrentDynamicMedication(dynamicMedicationQueue[currentMedIndex + 1]);
        setDynamicSubStepIndex(0);
      } else {
        // All medications processed, end dynamic sub-flow
        setIsDynamicSubFlowActive(false);

        // After completing all HT questions, check if female for pregnancy
        if (mergedFormData.sex === 'Female') {
          // Add current state to history and go to pregnancy
          setHistory(prev => [...prev, 'ht4']); // Represent the completed HT flow
          setCurrentStepId('pregnancy');
        } else {
          // Male - go to walking question  
          setHistory(prev => [...prev, 'ht4']); // Represent the completed HT flow
          setCurrentStepId('walking');
        }
      }
    }
  };

  // Handle back navigation
  const handleBack = () => {

    if (isComplete) {
      // If we're on the complete screen, go back to last step
      setIsComplete(false);
      if (isDynamicSubFlowActive || dynamicHistory.length > 0) {
        // Reactivate dynamic sub-flow if we were in it
        setIsDynamicSubFlowActive(true);
        if (dynamicHistory.length > 0) {
          const lastDynamicStep = dynamicHistory[dynamicHistory.length - 1];
          setCurrentDynamicMedication(lastDynamicStep.medication);
          setDynamicSubStepIndex(lastDynamicStep.stepIndex);
        }
      }
      return;
    }

    if (isDynamicSubFlowActive) {
      // Handle back navigation within dynamic sub-flow
      if (dynamicHistory.length === 0) {
        // Go back to HT1 form
        setIsDynamicSubFlowActive(false);
        setCurrentDynamicMedication(null);
        setDynamicSubStepIndex(0);
        setDynamicHistory([]);
        // Don't pop from main history as we're going back to HT1
        return;
      }

      // Go back within dynamic sub-flow
      const newDynamicHistory = [...dynamicHistory];
      const previousDynamicStep = newDynamicHistory.pop();

      if (previousDynamicStep) {
        setDynamicHistory(newDynamicHistory);
        setCurrentDynamicMedication(previousDynamicStep.medication);
        setDynamicSubStepIndex(previousDynamicStep.stepIndex);
      }
    } else {
      // Handle regular navigation
      if (history.length === 0) return;

      // Get the previous step from history
      const newHistory = [...history];
      const previousStepId = newHistory.pop();

      if (previousStepId) {
        setHistory(newHistory);
        setCurrentStepId(previousStepId);
      }
    }
  };

  // Check if back button should be shown
  const canGoBack = () => {
    return (history.length > 0 || isComplete || (isDynamicSubFlowActive && dynamicHistory.length > 0));
  };

  // Development helper function to jump to any step
  const jumpToStep = (stepId: string) => {
    // Reset dynamic sub-flow when jumping to a non-dynamic step
    if (!['ht2', 'ht3', 'ht4'].includes(stepId)) {
      setIsDynamicSubFlowActive(false);
      setCurrentDynamicMedication(null);
      setDynamicSubStepIndex(0);
      setDynamicHistory([]);
      setDynamicMedicationQueue([]);
    }

    // Reset completion state
    setIsComplete(false);

    // Set new current step
    setCurrentStepId(stepId);

    // Clear history for clean navigation
    setHistory([]);

    // Save current form data when jumping (for development)
    saveFormDataToStorage(formData);

    // Hide the navigation dropdown
    setShowDevNavigation(false);
  };

  // Development helper to simulate dynamic sub-flow
  const jumpToDynamicStep = (stepIndex: number, medication: string = 'Estrogen / estradiol') => {
    // Set up dynamic sub-flow state
    setIsDynamicSubFlowActive(true);
    setCurrentDynamicMedication(medication);
    setDynamicSubStepIndex(stepIndex);
    setDynamicMedicationQueue([medication]);
    setDynamicHistory([]);
    setIsComplete(false);
    setHistory(['ht1']); // Simulate coming from HT1

    // Set mock form data for dynamic steps
    setFormData(prev => ({
      ...prev,
      ht1Medications: [medication],
      hormoneTherapy: 'Yes'
    }));

    // Save updated form data
    saveFormDataToStorage({
      ...formData,
      ht1Medications: [medication],
      hormoneTherapy: 'Yes'
    });

    setShowDevNavigation(false);
  };

  // Render the current step component
  const renderCurrentStep = () => {
    if (isSubmitting) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex flex-col items-center justify-center gap-6">
          <Loader className="w-12 h-12 text-cyan-400 animate-spin" />
          <p className="text-slate-300 text-lg">Processando suas respostas...</p>
        </div>
      );
    }

    if (submitError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex flex-col items-center justify-center gap-6 px-6">
          <p className="text-slate-200 text-xl font-semibold text-center">Ocorreu um erro ao enviar o formulário.</p>
          <button
            onClick={() => { setSubmitError(false); setIsSubmitting(true); sendFormDataToWebhook(formData); }}
            className="px-6 py-3 bg-cyan-500 hover:bg-cyan-400 text-white rounded-xl font-medium transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      );
    }

    if (isComplete) {
      return <ResultsPage formData={formData} onBack={handleBack} checkoutUrl={checkoutUrl || undefined} fullPrice={fullPrice || undefined} matchedAmount={matchedAmount || undefined} calculatedIncome={calculatedIncome || undefined} urlParams={urlParams} />;
    }

    const currentStep = getCurrentStep();
    if (!currentStep) {
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center font-outfit px-6">
          <div className="text-center">
            <h1 className="text-2xl font-medium text-red-600 mb-4">
              Error: Step Not Found
            </h1>
            <p className="text-gray-600 mb-6">
              Step "{currentStepId}" is not defined in the form configuration.
            </p>
            <button
              onClick={() => {
                setCurrentStepId(getFirstStep().id);
                setHistory([]);
                setFormData({});
                clearFormDataFromStorage();
              }}
              className="py-2 px-4 bg-black text-white rounded-lg hover:bg-gray-800"
            >
              Reset Form
            </button>
          </div>
        </div>
      );
    }

    // Calculate question number based on step index
    const stepIndex = formConfig.findIndex(step => step.id === currentStepId);
    const questionNumber = stepIndex >= 0 ? stepIndex + 1 : undefined;

    // Render the step's component with the required props
    const StepComponent = currentStep.component;
    return (
      <StepComponent
        onContinue={handleContinue}
        onBack={handleBack}
        canGoBack={canGoBack()}
        formData={formData}
        currentMedication={currentDynamicMedication}
        questionNumber={questionNumber}
      />
    );
  };

  return (
    <div className="relative">
      {renderCurrentStep()}
    </div>
  );
}