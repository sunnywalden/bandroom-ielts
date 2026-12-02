import WorkplaceWorkspace from '../../WorkplaceWorkspace';

export default async function WorkplaceScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkplaceWorkspace initialRoute="scenario" initialScenarioId={decodeURIComponent(id)} />;
}
