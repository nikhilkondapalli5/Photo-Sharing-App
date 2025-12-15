import React from 'react';
import PropTypes from 'prop-types';
import { Typography, Button, Card, CardContent, Box, CardMedia } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchUser, deleteUser, fetchUserHighlights, fetchUserPhotos, fetchUserMentions } from '../../lib/api';
import './styles.css';
import useStore from "../../lib/store";



// Component to display user details
function UserDetail({ userId }) {

  const { currentUser: loggedInUser } = useStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();


  const { data: user, isLoading: isLoadingUser, isError, error } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
    enabled: !!userId,
  });

  // Fetch highlights from backend
  const { data: highlights, isLoading: isLoadingHighlights } = useQuery({
    queryKey: ['userHighlights', userId],
    queryFn: () => fetchUserHighlights(userId),
    enabled: !!userId,
  });

  // Fetch mentions
  // Fetch mentions
  const { data: mentions } = useQuery({
    queryKey: ['userMentions', userId],
    queryFn: () => fetchUserMentions(userId),
    enabled: !!userId,
  });

  // We still need all photos to calculate the correct index for navigation
  const { data: photos = [] } = useQuery({
    queryKey: ['photos', userId],
    queryFn: () => fetchUserPhotos(userId),
    enabled: !!userId,
  });

  if (isLoadingUser || isLoadingHighlights) {
    return <Typography variant="body1">Loading user details...</Typography>;
  }

  if (isError) {
    return <Typography variant="body1" color="error">{error.message || 'Failed to load user details'}</Typography>;
  }

  if (!user) {
    return <Typography variant="body1">User not found.</Typography>;
  }

  const { mostRecent: mostRecentPhoto, mostCommented: mostCommentedPhoto } = highlights || {};

  // Helper to find index in the original photos array (which matches the UserPhotos view order)
  const getPhotoIndex = (photoId) => {
    return photos.findIndex(p => p._id === photoId);
  };

  // Render user details
  return (
    <Card style={{ maxWidth: '800px', margin: '20px auto' }}>
      <CardContent>
        <Typography variant="h4" gutterBottom>
          {user.first_name} {user.last_name}
        </Typography>

        <Typography variant="body1" gutterBottom style={{ marginTop: '15px' }}>
          <strong>Location:</strong> {user.location}
        </Typography>

        <Typography variant="body1" gutterBottom>
          <strong>Occupation:</strong> {user.occupation}
        </Typography>

        <Typography variant="body1" gutterBottom>
          <strong>Description:</strong> {user.description}
        </Typography>

        <Button
          variant="contained"
          color="primary"
          component={Link}
          to={`/photos/${userId}`}
          style={{ marginTop: '20px' }}
        >
          View Photos
        </Button>
        {loggedInUser?._id === user._id && (
          <Button
            variant="contained"
            color="error"
            style={{ marginTop: "20px", marginLeft: "10px" }}
            onClick={async () => {
              if (!window.confirm("Are you sure you want to delete your entire account? This cannot be undone.")) return;

              await deleteUser(user._id);

              // Clear React Query cache
              queryClient.clear();

              // Clear global store (Zustand)
              useStore.getState().setCurrentUser(null);

              // Redirect
              navigate("/login", { replace: true });

            }}
          >
            Delete My Account
          </Button>
        )}

        {/* NEW SECTION: Photo Highlights */}
        {(mostRecentPhoto || mostCommentedPhoto) && (
          <Box mt={4}>
            <Typography variant="h6" gutterBottom>Photo Highlights</Typography>
            <Box display="flex" gap={4} flexWrap="wrap">

              {/* Most Recent Photo */}
              {mostRecentPhoto && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>Most Recently Uploaded</Typography>
                  <Link to={`/photos/${userId}/${getPhotoIndex(mostRecentPhoto._id)}`}>
                    <CardMedia
                      component="img"
                      image={`/images/${mostRecentPhoto.file_name}`}
                      alt="Most recent photo"
                      style={{ width: 150, height: 150, objectFit: 'cover', borderRadius: 4, border: '1px solid #ccc' }}
                    />
                  </Link>
                  <Typography variant="caption" display="block" mt={0.5}>
                    {new Date(mostRecentPhoto.date_time).toLocaleDateString()}
                  </Typography>
                </Box>
              )}

              {/* Most Commented Photo */}
              {mostCommentedPhoto && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>Most Commented</Typography>
                  <Link to={`/photos/${userId}/${getPhotoIndex(mostCommentedPhoto._id)}`}>
                    <CardMedia
                      component="img"
                      image={`/images/${mostCommentedPhoto.file_name}`}
                      alt="Most commented photo"
                      style={{ width: 150, height: 150, objectFit: 'cover', borderRadius: 4, border: '1px solid #ccc' }}
                    />
                  </Link>
                  <Typography variant="caption" display="block" mt={0.5}>
                    {mostCommentedPhoto.comments?.length || 0} comments
                  </Typography>
                </Box>
              )}
            </Box>
          </Box>
        )}

        {/* NEW SECTION: Mentions */}
        <Box mt={4}>
          <Typography variant="h6" gutterBottom>Mentions</Typography>
          {mentions && mentions.length > 0 ? (
            <Box display="flex" gap={4} flexWrap="wrap">
              {mentions.map((mention) => (
                <Box key={mention._id} style={{ maxWidth: 150 }}>
                  <Link to={`/photos/${mention.user_id}/${mention.index}`}>
                    <CardMedia
                      component="img"
                      image={`/images/${mention.file_name}`}
                      alt="Mentioned photo"
                      style={{ width: 150, height: 150, objectFit: 'cover', borderRadius: 4, border: '1px solid #ccc' }}
                    />
                  </Link>
                  <Typography variant="caption" display="block" mt={0.5}>
                    Photo by <Link to={`/users/${mention.user_id}`}>{mention.first_name} {mention.last_name}</Link>
                  </Typography>
                </Box>
              ))}
            </Box>
          ) : (
            <Typography variant="body2" color="textSecondary">
              No mentions found for this user.
            </Typography>
          )}
        </Box>

      </CardContent>
    </Card>
  );
}

UserDetail.propTypes = {
  userId: PropTypes.string.isRequired,
};

export default UserDetail;