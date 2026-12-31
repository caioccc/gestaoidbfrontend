import React from 'react';
import { IconInfoCircle } from '@tabler/icons-react';

interface EditorContextBarProps {
  text: string;
}

/**
 * Faixa de contexto do editor: uma frase calma explicando o escopo e como a
 * edição por toque funciona.
 */
export default function EditorContextBar({ text }: EditorContextBarProps) {
  return (
    <div className="sched-context-bar" role="status">
      <span className="sched-context-icon" aria-hidden="true">
        <IconInfoCircle size={16} />
      </span>
      <p>{text}</p>
    </div>
  );
}
