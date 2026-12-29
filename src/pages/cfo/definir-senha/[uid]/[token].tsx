import { useState } from 'react';
import { Alert, Button, Container, Paper, PasswordInput, Stack, Text, Title } from '@mantine/core';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { cfoAccessApi } from '../../../../api/cfoAccess';

export default function CFODefinirSenhaPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (password !== confirm) {
      setError('As senhas não conferem.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { uid, token } = router.query;
      const result = await cfoAccessApi.setPassword(String(uid), String(token), password);
      setEmail(result.email);
    } catch (err) {
      const data = (err as { response?: { data?: Record<string, string | string[]> } }).response?.data;
      setError([data?.password, data?.detail].flat().filter(Boolean).join(' ') || 'Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container size={420} py="xl">
      <Paper withBorder radius="md" p="lg">
        <Stack>
          <Title order={3}>Criar senha de acesso ao CFO</Title>
          {email ? (
            <>
              <Alert color="teal">Senha criada. Entre com o e-mail {email}.</Alert>
              <Button component={Link} href="/login">Ir para o login</Button>
            </>
          ) : (
            <>
              <Text size="sm" c="dimmed">Use pelo menos 8 caracteres e evite senhas óbvias.</Text>
              {error && <Alert color="red">{error}</Alert>}
              <PasswordInput label="Nova senha" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
              <PasswordInput label="Confirme a senha" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.currentTarget.value)} />
              <Button loading={saving} disabled={!password || !confirm} onClick={submit}>Salvar senha</Button>
            </>
          )}
        </Stack>
      </Paper>
    </Container>
  );
}
