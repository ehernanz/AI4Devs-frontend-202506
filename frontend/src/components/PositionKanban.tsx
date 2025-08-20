import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, IconButton, CircularProgress, Paper } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import axios from 'axios';

interface InterviewStep {
  id: number;
  name: string;
  orderIndex: number;
}

interface Candidate {
  id: number; // candidateId
  applicationId: number;
  fullName: string;
  currentInterviewStep: string;
  averageScore: number;
}

interface InterviewFlowResponse {
  positionName: string;
  interviewFlow: {
    interviewSteps: InterviewStep[];
  };
}

interface SortableItemProps {
  candidate: Candidate;
}

const CandidateCard: React.FC<SortableItemProps> = ({ candidate }) => {
  return (
    <Box
      sx={{
        p: 2,
        bgcolor: 'white',
        borderRadius: 2,
        boxShadow: '0px 10px 20px rgba(0,0,0,0.3)',
        border: '2px solid #1976d2',
        cursor: 'grabbing',
        transform: 'rotate(5deg)',
        minWidth: '200px',
        opacity: 0.95,
      }}
    >
      <Typography fontWeight={600}>{candidate.fullName}</Typography>
      <Typography variant="body2" color="text.secondary">
        Puntuación media: {candidate.averageScore ?? '-'}
      </Typography>
    </Box>
  );
};

const SortableItem: React.FC<SortableItemProps> = ({ candidate }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: candidate.applicationId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1, // Reducir opacidad pero no hacer invisible
  };

  return (
    <Box
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      sx={{
        mb: 2,
        p: 2,
        bgcolor: 'white',
        borderRadius: 2,
        boxShadow: isDragging ? '0px 10px 20px rgba(0,0,0,0.2)' : '0px 2px 4px rgba(0,0,0,0.1)',
        transition: 'all 0.2s ease',
        cursor: isDragging ? 'grabbing' : 'grab',
        border: isDragging ? '2px solid #1976d2' : '1px solid #e0e0e0',
        '&:hover': {
          boxShadow: '0px 4px 8px rgba(0,0,0,0.15)',
        },
      }}
    >
      <Typography fontWeight={600}>{candidate.fullName}</Typography>
      <Typography variant="body2" color="text.secondary">
        Puntuación media: {candidate.averageScore ?? '-'}
      </Typography>
    </Box>
  );
};

interface DroppableColumnProps {
  step: InterviewStep;
  candidates: Candidate[];
}

const DroppableColumn: React.FC<DroppableColumnProps> = ({ step, candidates }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: step.name,
  });

  return (
    <Box 
      ref={setNodeRef} 
      sx={{ 
        minHeight: 200, 
        backgroundColor: isOver ? '#e3f2fd' : 'transparent',
        borderRadius: 1,
        transition: 'background-color 0.3s ease',
        padding: 1,
        border: isOver ? '2px dashed #1976d2' : '2px dashed transparent',
      }}
    >
      <SortableContext items={candidates.map(c => c.applicationId)} strategy={verticalListSortingStrategy}>
        {candidates.map((candidate) => (
          <SortableItem key={candidate.applicationId} candidate={candidate} />
        ))}
        {candidates.length === 0 && (
          <Box 
            sx={{ 
              minHeight: 100,
              border: '2px dashed #ddd',
              borderRadius: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isOver ? '#1976d2' : '#999',
              fontSize: '0.9rem',
              fontWeight: isOver ? 600 : 400,
              backgroundColor: isOver ? 'rgba(25, 118, 210, 0.05)' : 'transparent',
              transition: 'all 0.3s ease',
            }}
          >
            {isOver ? 'Suelta aquí' : 'Columna vacía'}
          </Box>
        )}
      </SortableContext>
    </Box>
  );
};

const PositionKanban: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [positionName, setPositionName] = useState('');
  const [steps, setSteps] = useState<InterviewStep[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [columns, setColumns] = useState<{ [key: string]: Candidate[] }>({});
  const [error, setError] = useState('');
  const [activeCandidate, setActiveCandidate] = useState<Candidate | null>(null);
  
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');
        
        console.log('Fetching data for position:', id);
        
        const [flowRes, candidatesRes] = await Promise.all([
          axios.get<InterviewFlowResponse>(`http://localhost:3010/positions/${id}/interviewFlow`),
          axios.get<Candidate[]>(`http://localhost:3010/positions/${id}/candidates`),
        ]);
        
        console.log('Flow response:', flowRes.data);
        console.log('Candidates response:', candidatesRes.data);
        
        setPositionName(flowRes.data.positionName);
        
        // Verificar la estructura de la respuesta
        const interviewSteps = flowRes.data.interviewFlow.interviewSteps || [];
        console.log('Interview Steps:', interviewSteps);
        
        setSteps(interviewSteps);
        setCandidates(candidatesRes.data);
        // Agrupar candidatos por fase
        const grouped: { [key: string]: Candidate[] } = {};
        interviewSteps.forEach((step) => {
          grouped[step.name] = [];
        });
        candidatesRes.data.forEach((candidate) => {
          if (!grouped[candidate.currentInterviewStep]) grouped[candidate.currentInterviewStep] = [];
          grouped[candidate.currentInterviewStep].push(candidate);
        });
        setColumns(grouped);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(`Error cargando los datos: ${err}`);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const activeId = active.id as number;
    
    // Encontrar el candidato que se está arrastrando
    const candidate = candidates.find(c => c.applicationId === activeId);
    setActiveCandidate(candidate || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over) return;

    const activeId = active.id as number;
    const overId = over.id;

    // Encontrar el candidato que se está moviendo
    const activeCandidate = candidates.find(c => c.applicationId === activeId);
    if (!activeCandidate) return;

    const sourceColumn = activeCandidate.currentInterviewStep;
    let destColumn = '';

    // Determinar la columna de destino
    if (typeof overId === 'string') {
      // Si se suelta en una columna
      destColumn = overId;
    } else {
      // Si se suelta sobre otro candidato, usar su columna
      const overCandidate = candidates.find(c => c.applicationId === overId);
      if (overCandidate) {
        destColumn = overCandidate.currentInterviewStep;
      }
    }

    if (!destColumn || sourceColumn === destColumn) return;

    // Actualizar el estado local inmediatamente para mejor UX
    const newColumns = { ...columns };
    const sourceList = newColumns[sourceColumn].filter(c => c.applicationId !== activeId);
    const destList = [...(newColumns[destColumn] || []), activeCandidate];

    newColumns[sourceColumn] = sourceList;
    newColumns[destColumn] = destList;
    setColumns(newColumns);

    // Actualizar el candidato en el array de candidatos
    setCandidates((prev) =>
      prev.map((c) =>
        c.applicationId === activeId
          ? { ...c, currentInterviewStep: destColumn }
          : c
      )
    );

    // Actualizar backend
    try {
      const destStep = steps.find((s) => s.name === destColumn);
      if (destStep) {
        await axios.put(`http://localhost:3010/candidates/${activeCandidate.id}`, {
          applicationId: activeId,
          currentInterviewStep: destStep.id,
        });
      }
    } catch (error) {
      console.error('Error updating candidate stage:', error);
      setError('No se pudo actualizar la fase del candidato.');
      
      // Revertir cambios en caso de error
      const revertColumns = { ...columns };
      const revertSourceList = [...(revertColumns[sourceColumn] || []), activeCandidate];
      const revertDestList = revertColumns[destColumn].filter(c => c.applicationId !== activeId);
      
      revertColumns[sourceColumn] = revertSourceList;
      revertColumns[destColumn] = revertDestList;
      setColumns(revertColumns);
      
      setCandidates((prev) =>
        prev.map((c) =>
          c.applicationId === activeId
            ? { ...c, currentInterviewStep: sourceColumn }
            : c
        )
      );
    }
    
    // Limpiar el estado del drag
    setActiveCandidate(null);
  };

  if (loading) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh"><CircularProgress /></Box>;
  if (error) return <Typography color="error">{error}</Typography>;

  return (
    <Box sx={{ p: { xs: 1, md: 3 } }}>
      <Box display="flex" alignItems="center" mb={2}>
        <IconButton onClick={() => navigate(-1)} aria-label="Volver">
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" fontWeight={600} ml={1}>{positionName}</Typography>
      </Box>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <Box 
          sx={{ 
            display: 'flex', 
            gap: 2, 
            flexDirection: { xs: 'column', md: 'row' },
            width: '100%'
          }}
        >
          {steps.map((step) => (
            <Box key={step.id} sx={{ flex: 1, minWidth: { md: '300px' } }}>
              <Paper elevation={3} sx={{ p: 2, minHeight: 250, bgcolor: '#f5f5f5' }}>
                <Typography variant="subtitle1" fontWeight={700} mb={2}>
                  {step.name} ({(columns[step.name] || []).length})
                </Typography>
                <DroppableColumn step={step} candidates={columns[step.name] || []} />
              </Paper>
            </Box>
          ))}
        </Box>
        <DragOverlay>
          {activeCandidate ? <CandidateCard candidate={activeCandidate} /> : null}
        </DragOverlay>
      </DndContext>
    </Box>
  );
};

export default PositionKanban;
