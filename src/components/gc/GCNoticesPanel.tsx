import { useEffect, useState } from 'react';
import { ActionIcon, Badge, Button, Card, Checkbox, Group, Modal, Select, Stack, Switch, Text, Textarea, TextInput } from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { IconBell, IconCheck, IconEye, IconPin, IconPlus, IconTrash } from '@tabler/icons-react';
import { gcNoticesApi } from '../../api/accounts';
import { formatDateTimeBR } from '../../utils/formatDate';
import { useFeedback } from '../../hooks/useFeedback';
import type { GCNotice } from '../../types';

const PRIORITY_COLOR: any = { NORMAL: 'blue', IMPORTANTE: 'orange', URGENTE: 'red' };

export default function GCNoticesPanel({ canManage, openSignal }: { canManage: boolean; openSignal?: number }) {
  const fb = useFeedback();
  const [items, setItems] = useState<GCNotice[]>([]);
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<GCNotice | null>(null);
  const [form, setForm] = useState<any>({ title:'', message:'', priority:'NORMAL', pinned:false, expires_at:null, link_url:'', link_label:'', is_active:true });
  const [reads, setReads] = useState<any>(null);
  const [readsOpen, setReadsOpen] = useState(false);

  const load = () => { gcNoticesApi.list().then((d)=>setItems(Array.isArray(d)?d:(d.results||[]))).catch(()=>{}); };
  useEffect(()=>{ load(); },[]);

  const openNew = () => { setEditing(null); setForm({ title:'', message:'', priority:'NORMAL', pinned:false, expires_at:null, link_url:'', link_label:'', is_active:true }); setOpened(true); };
  const openEdit = (n: GCNotice) => { setEditing(n); setForm({ title:n.title, message:n.message, priority:n.priority, pinned:n.pinned, expires_at:n.expires_at?new Date(n.expires_at):null, link_url:n.link_url||'', link_label:n.link_label||'', is_active:n.is_active }); setOpened(true); };

  const save = async () => {
    if (!form.title.trim() || !form.message.trim()) { fb.error('Preencha título e mensagem.'); return; }
    const payload = { ...form, expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null };
    try {
      if (editing) await gcNoticesApi.update(editing.id, payload); else await gcNoticesApi.create(payload);
      fb.success('Aviso salvo.'); setOpened(false); load();
    } catch (e:any) { fb.error(e?.response?.data?.detail || 'Erro ao salvar aviso.'); }
  };
  const remove = async (n: GCNotice) => { if(!confirm('Excluir este aviso?')) return; try { await gcNoticesApi.remove(n.id); fb.success('Aviso removido.'); load(); } catch(e:any){ fb.error(e?.response?.data?.detail || 'Não foi possível excluir.'); } };
  const ack = async (n: GCNotice) => { try { await gcNoticesApi.ack(n.id); fb.success('Marcado como ciente.'); load(); } catch(e:any){ fb.error(e?.response?.data?.detail || 'Erro.'); } };
  const openReads = async (n: GCNotice) => { try { const d = await gcNoticesApi.reads(n.id); setReads({notice:n, ...d}); setReadsOpen(true); } catch(e:any){ fb.error(e?.response?.data?.detail || 'Erro ao carregar leituras.'); } };

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Text fw={600}>Mural de Avisos da Supervisão</Text>
        {canManage && <Button leftSection={<IconPlus size={16}/>} onClick={openNew}>Novo aviso</Button>}
      </Group>

      <Stack gap="sm">
        {items.map((n)=> (
          <Card key={n.id} withBorder radius="md" padding="md" style={{ borderLeft: `5px solid var(--mantine-color-${PRIORITY_COLOR[n.priority]||'blue'}-6)` }}>
            <Group justify="space-between" align="flex-start">
              <Stack gap={4} style={{flex:1}}>
                <Group gap="xs">
                  {n.pinned && <Badge leftSection={<IconPin size={10}/>} color="gray" variant="light">Fixado</Badge>}
                  <Badge color={PRIORITY_COLOR[n.priority]||'blue'} variant="light">{n.priority === 'NORMAL' ? 'Normal' : n.priority === 'IMPORTANTE' ? 'Importante' : 'Urgente'}</Badge>
                  {n.expires_at && <Text size="xs" c="dimmed">Válido até {formatDateTimeBR(n.expires_at)}</Text>}
                </Group>
                <Text fw={700}>{n.title}</Text>
                <Text size="sm" style={{whiteSpace:'pre-wrap'}}>{n.message}</Text>
                {n.link_url && <Text size="sm"><a href={n.link_url} target="_blank" rel="noreferrer">{n.link_label || n.link_url}</a></Text>}
                <Text size="xs" c="dimmed">Por {n.created_by_name || 'Supervisão'} • {formatDateTimeBR(n.created_at)}</Text>
              </Stack>
              <Group gap={6}>
                {!n.my_read ? (
                  <Button size="xs" variant="light" leftSection={<IconCheck size={14}/>} onClick={()=>ack(n)}>Ciente / Lido</Button>
                ) : (
                  <Badge color="green" variant="light" leftSection={<IconCheck size={10}/>}>Lido</Badge>
                )}
                {canManage && <ActionIcon variant="subtle" onClick={()=>openEdit(n)}><IconEye size={16}/></ActionIcon>}
                {canManage && <ActionIcon variant="subtle" color="red" onClick={()=>remove(n)}><IconTrash size={16}/></ActionIcon>}
              </Group>
            </Group>
            {canManage && <Group mt="xs"><Text size="xs" c="dimmed">Confirmações: {n.read_count}</Text><Button size="xs" variant="subtle" onClick={()=>openReads(n)}>Ver quem leu</Button></Group>}
          </Card>
        ))}
        {items.length===0 && <Text c="dimmed">Nenhum aviso no momento.</Text>}
      </Stack>

      <Modal opened={opened} onClose={()=>setOpened(false)} title={editing ? 'Editar aviso' : 'Novo aviso'} centered>
        <Stack>
          <TextInput label="Título" value={form.title} onChange={(e)=>setForm({...form,title:e.currentTarget.value})} required />
          <Textarea label="Mensagem" value={form.message} onChange={(e)=>setForm({...form,message:e.currentTarget.value})} minRows={4} required />
          <Select label="Prioridade" data={[{value:'NORMAL',label:'Normal'},{value:'IMPORTANTE',label:'Importante'},{value:'URGENTE',label:'Urgente'}]} value={form.priority} onChange={(v)=>setForm({...form,priority:v||'NORMAL'})} />
          <Switch label="Fixar no topo" checked={!!form.pinned} onChange={(e)=>setForm({...form,pinned:e.currentTarget.checked})} />
          <DateTimePicker label="Validade (opcional)" value={form.expires_at} onChange={(v)=>setForm({...form,expires_at:v})} clearable valueFormat="DD/MM/YYYY HH:mm" />
          <TextInput label="Link opcional" value={form.link_url} onChange={(e)=>setForm({...form,link_url:e.currentTarget.value})} />
          <TextInput label="Texto do link" value={form.link_label} onChange={(e)=>setForm({...form,link_label:e.currentTarget.value})} />
          <Switch label="Ativo" checked={!!form.is_active} onChange={(e)=>setForm({...form,is_active:e.currentTarget.checked})} />
          <Group justify="flex-end"><Button variant="default" onClick={()=>setOpened(false)}>Cancelar</Button><Button onClick={save}>Salvar</Button></Group>
        </Stack>
      </Modal>

      <Modal opened={readsOpen} onClose={()=>setReadsOpen(false)} title="Confirmações de leitura" centered>
        {reads && (
          <Stack>
            <Text size="sm"><b>{reads.notice?.title}</b></Text>
            <Text size="sm" c="dimmed">{reads.read_count} de {reads.total_leaders} líderes confirmaram.</Text>
            {reads.reads?.map((r:any)=>(<Group key={r.member_id} justify="space-between"><Text size="sm">{r.member_name}</Text><Text size="xs" c="dimmed">{formatDateTimeBR(r.read_at)}</Text></Group>))}
            {(!reads.reads || reads.reads.length===0) && <Text size="sm" c="dimmed">Ainda sem confirmações.</Text>}
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
