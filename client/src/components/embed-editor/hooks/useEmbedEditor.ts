import { useRef, useCallback } from "react";
import { EmbedData, EmbedFieldData } from "../types";
import { insertAtCursor, uid } from "../utils";

export function useEmbedEditor(value: EmbedData, onChange: (v: EmbedData) => void, maxFields: number) {
    const activeTarget = useRef<{ el: HTMLTextAreaElement | HTMLInputElement; setter: (v: string) => void } | null>(null);

    const registerFocus = useCallback(
        (el: HTMLTextAreaElement | HTMLInputElement, setter: (v: string) => void) => {
            activeTarget.current = { el, setter };
        },
        []
    );

    const set = useCallback((patch: Partial<EmbedData>) => {
        onChange({ ...value, ...patch });
    }, [value, onChange]);

    const handlePickPlaceholder = useCallback((val: string) => {
        const t = activeTarget.current;
        if (t) {
            insertAtCursor(t.el, t.el.value, t.setter, val);
        } else {
            set({ description: (value.description || "") + val });
        }
    }, [value.description, set]);

    const addField = useCallback(() => {
        if (value.fields.length >= maxFields) return;
        set({ fields: [...value.fields, { id: uid(), name: "", value: "", inline: false }] });
    }, [value.fields, maxFields, set]);

    const updateField = useCallback((id: string, patch: Partial<EmbedFieldData>) => {
        set({ fields: value.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
    }, [value.fields, set]);

    const removeField = useCallback((id: string) => {
        set({ fields: value.fields.filter((f) => f.id !== id) });
    }, [value.fields, set]);

    const calculateTotalSize = useCallback(() => {
        let size = 0;
        if (value.content) size += value.content.length;
        if (value.authorName) size += value.authorName.length;
        if (value.title) size += value.title.length;
        if (value.description) size += value.description.length;
        if (value.footerText) size += value.footerText.length;
        value.fields.forEach((f) => {
            size += f.name.length + f.value.length;
        });
        return size;
    }, [value]);

    return {
        activeTarget,
        registerFocus,
        set,
        handlePickPlaceholder,
        addField,
        updateField,
        removeField,
        calculateTotalSize
    };
}
