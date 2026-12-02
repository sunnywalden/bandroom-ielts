import WorkplaceWorkspace from '../../WorkplaceWorkspace';

export default async function WorkplaceFeedbackDetailPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  return <WorkplaceWorkspace initialRoute="feedback" initialAttemptId={decodeURIComponent(attemptId)} />;
}
