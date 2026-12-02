import { useEffect } from 'react';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import FontFamily from '@tiptap/extension-text-style/font-family';
import FontSize from '@tiptap/extension-text-style/font-size';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { Link, RichTextEditor } from '@mantine/tiptap';
import { Select } from '@mantine/core';
import { useLanguage } from '../i18n';

interface RichTextProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  showFontControls?: boolean;
  minHeight?: number;
}

const normalize = (html: string) => (html === '<p></p>' ? '' : html);

const FONT_FAMILIES: Record<string, string> = {
  sans: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
  serif: "Georgia,'Times New Roman',serif",
  mono: "'Roboto Mono','Courier New',monospace",
  condensed: "'Arial Narrow','Roboto Condensed',Arial,sans-serif",
};

const FONT_SIZES = ['10px', '12px', '14px', '16px', '18px', '20px', '24px', '28px'];

export function RichText({
  value,
  onChange,
  placeholder,
  showFontControls = false,
  minHeight = 280,
}: RichTextProps) {
  const { t } = useLanguage();
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      Highlight,
      Subscript,
      Superscript,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
      Link,
    ],
    content: value || '',
    onUpdate: ({ editor: e }) => {
      onChange(e.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const desired = value || '';
    if (normalize(editor.getHTML()) !== normalize(desired)) {
      editor.commands.setContent(desired, { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) return null;

  return (
    <RichTextEditor editor={editor} spellCheck styles={{ content: { minHeight } }}>
      <RichTextEditor.Toolbar>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.Bold />
          <RichTextEditor.Italic />
          <RichTextEditor.Underline />
          <RichTextEditor.Strikethrough />
          <RichTextEditor.Subscript />
          <RichTextEditor.Superscript />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.H1 />
          <RichTextEditor.H2 />
          <RichTextEditor.H3 />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.BulletList />
          <RichTextEditor.OrderedList />
          <RichTextEditor.Blockquote />
          <RichTextEditor.Code />
          <RichTextEditor.Hr />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.Highlight />
          <RichTextEditor.ColorPicker
            colors={[
              '#111827',
              '#4b5563',
              '#9ca3af',
              '#7f1d1d',
              '#b91c1c',
              '#ea580c',
              '#a16207',
              '#166534',
              '#065f46',
              '#1d4ed8',
              '#3730a3',
              '#6b21a8',
              '#9d174d',
            ]}
          />
        </RichTextEditor.ControlsGroup>
        {showFontControls && (
          <RichTextEditor.ControlsGroup>
            <Select
              aria-label={t.folders.fontFamily}
              placeholder={t.folders.fontFamily}
              data={[
                { value: 'sans', label: t.folders.fontSans },
                { value: 'serif', label: t.folders.fontSerif },
                { value: 'mono', label: t.folders.fontMono },
                { value: 'condensed', label: t.folders.fontCondensed },
              ]}
              w={135}
              size="xs"
              clearable
              allowDeselect={false}
              onChange={(value) => {
                if (!value) {
                  editor.chain().focus().unsetFontFamily().run();
                  return;
                }
                editor.chain().focus().setFontFamily(FONT_FAMILIES[value]).run();
              }}
            />
            <Select
              aria-label={t.folders.textSize}
              placeholder={t.folders.textSize}
              data={FONT_SIZES.map((value) => ({
                value,
                label: value.replace('px', ''),
              }))}
              w={86}
              size="xs"
              clearable
              allowDeselect={false}
              onChange={(value) => {
                if (!value) {
                  editor.chain().focus().unsetFontSize().run();
                  return;
                }
                editor.chain().focus().setFontSize(value).run();
              }}
            />
          </RichTextEditor.ControlsGroup>
        )}
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.Link />
          <RichTextEditor.Unlink />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.AlignLeft />
          <RichTextEditor.AlignCenter />
          <RichTextEditor.AlignRight />
          <RichTextEditor.AlignJustify />
        </RichTextEditor.ControlsGroup>
        <RichTextEditor.ControlsGroup>
          <RichTextEditor.Undo />
          <RichTextEditor.Redo />
          <RichTextEditor.ClearFormatting />
        </RichTextEditor.ControlsGroup>
      </RichTextEditor.Toolbar>
      <RichTextEditor.Content />
    </RichTextEditor>
  );
}