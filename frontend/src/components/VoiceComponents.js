import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Voice Input Component for Atlas AI (Phase 6)
 * Uses Web Speech API for speech-to-text
 */
export function VoiceInput({ onTranscript, disabled }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    // Check if browser supports Speech Recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcriptPiece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcriptPiece + ' ';
          } else {
            interimTranscript += transcriptPiece;
          }
        }

        setTranscript(finalTranscript || interimTranscript);
        
        if (finalTranscript && onTranscript) {
          onTranscript(finalTranscript.trim());
        }
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [onTranscript]);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      setTranscript('');
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
    return null; // Don't show if not supported
  }

  return (
    <div className=\"flex items-center gap-2\">
      <Button
        type=\"button\"
        onClick={toggleListening}
        disabled={disabled}
        className={`rounded-full p-3 ${isListening ? 'animate-pulse' : ''}`}
        style={{
          background: isListening
            ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
            : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}
        data-testid=\"voice-input-btn\"
      >
        {isListening ? <MicOff size={20} /> : <Mic size={20} />}
      </Button>
      {isListening && transcript && (
        <span className=\"text-sm animate-pulse\" style={{ color: '#667eea' }}>
          {transcript}...
        </span>
      )}
    </div>
  );
}

/**
 * Voice Output Component for Atlas AI (Phase 6)
 * Uses Web Speech API for text-to-speech
 */
export function VoiceOutput({ enabled, onToggle }) {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speak = (text) => {
    if (!enabled || !window.speechSynthesis) return;

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    
    // Try to use a natural voice
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(voice => 
      voice.name.includes('Google') || voice.name.includes('Natural')
    ) || voices[0];
    
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // Expose speak function globally for use in chat
  useEffect(() => {
    if (enabled) {
      window.atlasSpeak = speak;
    } else {
      window.atlasSpeak = null;
    }
  }, [enabled]);

  if (!window.speechSynthesis) {
    return null; // Don't show if not supported
  }

  return (
    <Button
      type=\"button\"
      onClick={onToggle}
      variant=\"ghost\"
      className=\"rounded-full p-2\"
      style={{ color: enabled ? '#667eea' : '#94A3B8' }}
      data-testid=\"voice-output-toggle\"
    >
      {enabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
      {isSpeaking && <span className=\"ml-2 text-xs animate-pulse\">Speaking...</span>}
    </Button>
  );
}

export default { VoiceInput, VoiceOutput };
