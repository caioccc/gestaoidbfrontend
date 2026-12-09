import { useEffect, useMemo, useState } from 'react';
import { ActionIcon, Badge, Button, FileInput, Group, Image, Menu, Modal, Pagination, Select, SimpleGrid, Stack, Table, Text, TextInput, Textarea } from '@mantine/core';
import { IconBrandWhatsapp, IconCopy, IconDots, IconDownload, IconEye, IconPencil, IconPlus, IconQrcode, IconTrash } from '@tabler/icons-react';
import { gcMaterialsApi } from '../../api/accounts';
import { useFeedback } from '../../hooks/useFeedback';
import { absoluteUrl, copyToClipboard } from '../../utils/share';
import QrShareCard, { downloadQrPng } from '../QrShareCard';
import { useIsMobile } from '../../hooks/useIsMobile';
import MobileItemCard from '../MobileItemCard';
import type { GrowthGroupMaterial } from '../../types';

const CATEGORIES = [
  { value: 'ESTUDO_SEMANAL', label: 'Estudo Semanal' },
  { value: 'QUEBRA_GELO', label: 'Quebra-Gelo' },
  { value: 'TREINAMENTO_LIDERES', label: 'Treinamento de Líderes' },
  { value: 'DIVULGACAO', label: 'Divulgação' },
  { value: 'PALAVRA_VIDEO_CURTO', label: 'Palavra / Vídeo Curto' },
];
const TYPES = [
  { value: 'PDF', label: 'PDF' },
  { value: 'IMAGE', label: 'Imagem' },
  { value: 'VIDEO', label: 'Vídeo Curto' },
  { value: 'YOUTUBE', label: 'YouTube' },
];
const LIMITS: Record<string, number> = { PDF: 15 * 1024 * 1024, IMAGE: 8 * 1024 * 1024, VIDEO: 50 * 1024 * 1024 };
const ACCEPT: Record<string, string> = { PDF: 'application/pdf', IMAGE: 'image/jpeg,image/png,image/webp', VIDEO: 'video/mp4,video/webm,video/quicktime' };

function ytId(url: string) {
  const m = (url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/);
  if (m) return m[1];
  const m2 = (url || '').match(/[?&]v=([A-Za-z0-9_-]{6,})/);
  return m2 ? m2[1] : '';
}

export default function GCMaterialsPanel({ canManage, openSignal }: { canManage: boolean; openSignal?: number }) {
  const fb = useFeedback();
  const isMobile = useIsMobile();
  const [items, setItems] = useState<GrowthGroupMaterial[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<GrowthGroupMaterial | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<GrowthGroupMaterial | null>(null);
  const [qrItem, setQrItem] = useState<GrowthGroupMaterial | null>(null);
  const [toDelete, setToDelete] = useState<GrowthGroupMaterial | null>(null);
  const [form, setForm] = useState<any>({ title: '', description: '', category: 'ESTUDO_SEMANAL', media_type: 'PDF', youtube_url: '', publico: true, is_active: true, file: null as File | null });

  const load = () => {
    setLoading(true);
    gcMaterialsApi.list({ search: search || undefined, media_type: typeFilter || undefined, category: catFilter || undefined })
      .then((data) => setItems(Array.isArray(data) ? data : (data.results || [])))
      .catch((e) => fb.fromError(e, 'Erro ao carregar materiais.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [search, typeFilter, catFilter]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page]);

  const openCreate = () => { setEditing(null); setForm({ title: '', description: '', category: 'ESTUDO_SEMANAL', media_type: 'PDF', youtube_url: '', publico: true, is_active: true, file: null }); setOpened(true); };
  const openEdit = (m: GrowthGroupMaterial) => { setEditing(m); setForm({ title: m.title, description: m.description || '', category: m.category, media_type: m.media_type, youtube_url: m.youtube_url || '', publico: m.publico, is_active: m.is_active, file: null }); setOpened(true); };

  const validateClient = (): string | null => {
    if (!form.title.trim()) return 'Informe o título.';
    if (form.media_type === 'YOUTUBE') {
      if (!ytId(form.youtube_url)) return 'Informe uma URL válida do YouTube (watch, youtu.be ou shorts).';
      return null;
    }
    const f: File | null = form.file;
    if (!editing && !f) return 'Selecione um arquivo.';
    if (f) {
      const limit = LIMITS[form.media_type];
      if (limit && f.size > limit) return `Arquivo excede o limite de ${Math.round(limit/1024/1024)} MB.`;
      const okExt: Record<string,string[]> = { PDF:['.pdf'], IMAGE:['.jpg','.jpeg','.png','.webp'], VIDEO:['.mp4','.webm','.mov'] };
      const name = (f.name||'').toLowerCase();
      if (!(okExt[form.media_type]||[]).some(ext=>name.endsWith(ext))) return 'Formato de arquivo não permitido para este tipo.';
    }
    return null;
  };

  const save = async () => {
    const err = validateClient();
    if (err) { fb.error(err); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description || '');
      fd.append('category', form.category);
      fd.append('media_type', form.media_type);
      fd.append('publico', String(!!form.publico));
      fd.append('is_active', String(!!form.is_active));
      if (form.media_type === 'YOUTUBE') fd.append('youtube_url', form.youtube_url || '');
      if (form.file) fd.append('file', form.file);
      if (editing) await gcMaterialsApi.update(editing.id, fd); else await gcMaterialsApi.create(fd);
      fb.success('Material salvo.');
      setOpened(false); load();
    } catch (e:any) {
      const msg = e?.response?.data?.file?.[0] || e?.response?.data?.youtube_url?.[0] || e?.response?.data?.detail || 'Erro ao salvar material.';
      fb.error(msg);
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!toDelete) return;
    try { await gcMaterialsApi.remove(toDelete.id); fb.success('Material removido.'); setToDelete(null); load(); }
    catch (e:any) { fb.error(e?.response?.data?.detail || 'Não foi possível remover.'); }
  };

  const publicLink = (m: GrowthGroupMaterial) => absoluteUrl(`/p/materiais-gc/${m.public_code}`);
  const shareWhats = (m: GrowthGroupMaterial) => {
    const url = publicLink(m);
    const text = `*${m.title}*\n${m.category_display || ''}${m.description ? `\n${m.description}` : ''}\n\nAcesse: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const actionsMenu = (m: GrowthGroupMaterial) => (
    <>
      <Menu.Item leftSection={<IconEye size={14} />} onClick={()=>setPreview(m)}>Visualizar</Menu.Item>
      {m.file_url && <Menu.Item leftSection={<IconDownload size={14} />} component="a" href={m.file_url} target="_blank">Abrir/Baixar</Menu.Item>}
      {m.publico && <Menu.Item leftSection={<IconCopy size={14} />} onClick={async()=>{await copyToClipboard(publicLink(m)); fb.success('Link copiado.');}}>Copiar link</Menu.Item>}
      {m.publico && <Menu.Item leftSection={<IconQrcode size={14} />} onClick={()=>setQrItem(m)}>QR Code</Menu.Item>}
      {m.publico && <Menu.Item leftSection={<IconBrandWhatsapp size={14} />} onClick={()=>shareWhats(m)}>WhatsApp</Menu.Item>}
      {canManage && <Menu.Divider />}
      {canManage && <Menu.Item leftSection={<IconPencil size={14} />} onClick={()=>openEdit(m)}>Editar</Menu.Item>}
      {canManage && <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={()=>setToDelete(m)}>Excluir</Menu.Item>}
    </>
  );

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group>
          <TextInput placeholder="Buscar por título/descrição" value={search} onChange={(e)=>{setSearch(e.currentTarget.value); setPage(1);}} />
          <Select placeholder="Tipo de mídia" clearable data={[{value:'',label:'Todos'},...TYPES]} value={typeFilter} onChange={(v)=>{setTypeFilter(v && v!==''?v:null); setPage(1);}} />
          <Select placeholder="Categoria" clearable data={CATEGORIES} value={catFilter} onChange={(v)=>{setCatFilter(v); setPage(1);}} />
        </Group>
        {canManage && <Button leftSection={<IconPlus size={16}/>} onClick={openCreate}>Novo material</Button>}
      </Group>

      {isMobile ? (
        <Stack gap="xs">
          {paged.map((m) => (
            <MobileItemCard key={m.id} actions={actionsMenu(m)} testId={`material-card-${m.id}`}>
              <div style={{ minWidth: 0 }}>
                <Text fw={500} lineClamp={1}>{m.title}</Text>
                <Text size="xs" c="dimmed" lineClamp={1}>{m.description || m.category_display}</Text>
                <Group gap={6} mt={4}>
                  <Badge variant="light" size="xs">{m.media_type_display}</Badge>
                  {m.publico ? <Badge color="green" variant="light" size="xs">Público</Badge> : <Badge color="gray" variant="light" size="xs">Interno</Badge>}
                </Group>
              </div>
            </MobileItemCard>
          ))}
          {!loading && paged.length === 0 && <Text c="dimmed" ta="center">Nenhum material encontrado.</Text>}
        </Stack>
      ) : (
        <Table striped highlightOnHover>
          <Table.Thead><Table.Tr><Table.Th>Título</Table.Th><Table.Th>Categoria</Table.Th><Table.Th>Tipo</Table.Th><Table.Th>Público</Table.Th><Table.Th>Ações</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>
            {paged.map((m) => (
              <Table.Tr key={m.id}>
                <Table.Td><Text fw={500}>{m.title}</Text><Text size="xs" c="dimmed" lineClamp={1}>{m.description}</Text></Table.Td>
                <Table.Td>{m.category_display}</Table.Td>
                <Table.Td><Badge variant="light">{m.media_type_display}</Badge></Table.Td>
                <Table.Td>{m.publico ? <Badge color="green" variant="light">Público</Badge> : <Badge color="gray" variant="light">Interno</Badge>}</Table.Td>
                <Table.Td>
                  <Menu position="bottom-end" withArrow>
                    <Menu.Target><ActionIcon variant="subtle"><IconDots size={16}/></ActionIcon></Menu.Target>
                    <Menu.Dropdown>{actionsMenu(m)}</Menu.Dropdown>
                  </Menu>
                </Table.Td>
              </Table.Tr>
            ))}
            {!loading && paged.length === 0 && <Table.Tr><Table.Td colSpan={5}><Text c="dimmed" ta="center">Nenhum material encontrado.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      )}
      <Pagination total={Math.max(1, Math.ceil(items.length / pageSize))} value={page} onChange={setPage} />

      <Modal opened={opened} onClose={()=>setOpened(false)} title={editing ? 'Editar material' : 'Novo material'} centered>
        <Stack>
          <TextInput label="Título" value={form.title} onChange={(e)=>setForm({...form,title:e.currentTarget.value})} required />
          <Textarea label="Descrição" value={form.description} onChange={(e)=>setForm({...form,description:e.currentTarget.value})} />
          <Select label="Categoria" data={CATEGORIES} value={form.category} onChange={(v)=>setForm({...form,category:v||'ESTUDO_SEMANAL'})} />
          <Select label="Tipo de mídia" data={TYPES} value={form.media_type} onChange={(v)=>setForm({...form,media_type:v||'PDF', file:null})} />
          {form.media_type === 'YOUTUBE' ? (
            <TextInput label="URL do YouTube" placeholder="https://www.youtube.com/watch?v=..." value={form.youtube_url} onChange={(e)=>setForm({...form,youtube_url:e.currentTarget.value})} />
          ) : (
            <FileInput label="Arquivo" placeholder="Selecione o arquivo" accept={ACCEPT[form.media_type]} value={form.file} onChange={(file)=>setForm({...form,file})}
              description={form.media_type==='PDF' ? 'PDF até 15 MB.' : form.media_type==='IMAGE' ? 'JPG, PNG ou WEBP até 8 MB.' : 'MP4, WEBM ou MOV até 50 MB.'} />
          )}
          {form.media_type==='YOUTUBE' && ytId(form.youtube_url) && (
            <iframe src={`https://www.youtube.com/embed/${ytId(form.youtube_url)}`} style={{width:'100%',height:220,border:0,borderRadius:8}} allowFullScreen />
          )}
          {form.file && form.media_type==='IMAGE' && <Image src={URL.createObjectURL(form.file)} radius="md" mah={220} fit="contain" />}
          <Select label="Visibilidade" data={[{value:'public',label:'Público (com link/QR)'},{value:'private',label:'Interno'}]} value={form.publico?'public':'private'} onChange={(v)=>setForm({...form,publico:v!=='private'})} />
          <Group justify="flex-end"><Button variant="default" onClick={()=>setOpened(false)}>Cancelar</Button><Button loading={saving} onClick={save}>Salvar</Button></Group>
        </Stack>
      </Modal>

      <Modal opened={!!preview} onClose={()=>setPreview(null)} title={preview?.title || 'Preview'} size="lg" centered>
        {preview?.media_type === 'IMAGE' && preview.file_url && <Image src={preview.file_url} radius="md" fit="contain" mah={500} />}
        {preview?.media_type === 'VIDEO' && preview.file_url && <video src={preview.file_url} controls style={{width:'100%', maxHeight:500, borderRadius:8}} />}
        {preview?.media_type === 'PDF' && preview.file_url && <iframe src={preview.file_url} style={{width:'100%',height:500,border:0,borderRadius:8}} />}
        {preview?.media_type === 'YOUTUBE' && preview.youtube_embed_url && <iframe src={preview.youtube_embed_url} style={{width:'100%',height:360,border:0,borderRadius:8}} allowFullScreen />}
        {preview?.description && <Text mt="sm">{preview.description}</Text>}
      </Modal>

      <Modal opened={!!qrItem} onClose={()=>setQrItem(null)} title="QR Code do material" centered>
        {qrItem && (
          <Stack align="center">
            <Text fw={600}>{qrItem.title}</Text>
            <Text size="sm" c="dimmed">{qrItem.category_display}</Text>
            <QrShareCard url={publicLink(qrItem)} />
            <Group>
              <Button variant="light" leftSection={<IconCopy size={16}/>} onClick={async()=>{await copyToClipboard(publicLink(qrItem)); fb.success('Link copiado.');}}>Copiar link</Button>
              <Button variant="light" component="a" href={publicLink(qrItem)} target="_blank">Abrir link</Button>
            </Group>
          </Stack>
        )}
      </Modal>

      <Modal opened={!!toDelete} onClose={()=>setToDelete(null)} title="Excluir material" centered>
        <Stack>
          <Text>Deseja excluir <b>{toDelete?.title}</b>?</Text>
          <Group justify="flex-end"><Button variant="default" onClick={()=>setToDelete(null)}>Cancelar</Button><Button color="red" onClick={remove}>Excluir</Button></Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
