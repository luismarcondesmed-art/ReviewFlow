import React from 'react';
import { TutorialContent } from '../components/TutorialContent';
import { Modal } from './Modal';

export const TutorialModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => <Modal isOpen={isOpen} onClose={onClose} title="Guia ReviewFlow 2.0" creator><TutorialContent key={String(isOpen)} onClose={onClose} /></Modal>;
