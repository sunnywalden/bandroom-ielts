import WorkplaceWorkspace from '../../../WorkplaceWorkspace';

export default async function WorkplaceScenarioPracticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkplaceWorkspace initialRoute="practice" initialScenarioId={decodeURIComponent(id)} />;
}
