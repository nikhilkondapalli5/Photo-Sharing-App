
import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  Typography, Card, CardContent, CardMedia, Divider,
  Button, Box
} from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MentionsInput, Mention } from 'react-mentions';
import { io } from "socket.io-client";
import useStore from '../../lib/store';
import { fetchUserPhotos, fetchUser, addComment, toggleLike, deletePhoto, deleteComment, fetchUsers } from '../../lib/api';
import './styles.css';

const socket = io("http://localhost:3001", {
  withCredentials: true
});


function UserPhotos({ userId, photoIndex }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { advancedFeaturesEnabled, currentUser: loggedInUser } = useStore();
  const navigate = useNavigate();

  const [commentText, setCommentText] = useState({});
  const queryClient = useQueryClient();

  const commentMutation = useMutation({
    mutationFn: ({ photoId, text, mentions }) => addComment(photoId, text, mentions),
    onSuccess: () => {
      queryClient.invalidateQueries(['photos', userId]);
    },
  });

  const likeMutation = useMutation({
    mutationFn: (photoId) => toggleLike(photoId),
    onSuccess: async (data, photoId) => {
      // Optimistically update the cache immediately
      queryClient.setQueryData(['photos', userId], (oldPhotos) => {
        if (!oldPhotos) return oldPhotos;

        const updated = oldPhotos.map(photo => {
          if (photo._id === photoId) {
            return {
              ...photo,
              likes: data.likes || []
            };
          }
          return photo;
        });

        return updated;
      });

      // Force a refetch to ensure consistency
      await queryClient.invalidateQueries(['photos', userId]);
      await queryClient.refetchQueries(['photos', userId]);
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (photoId) => deletePhoto(photoId),
    onSuccess: () => {
      queryClient.invalidateQueries(['photos', userId]);
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId) => deleteComment(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries(['photos', userId]);
    },
  });



  const handleCommentSubmit = (photoId) => {
    const rawText = commentText[photoId]?.trim();
    if (!rawText) return;

    // Extract mentions and clean text
    // react-mentions default markup is @[display](id)
    const mentionRegex = /@\[(.*?)\]\((.*?)\)/g;
    const mentions = [];
    // Find all matches
    let match = mentionRegex.exec(rawText);
    while (match !== null) {
      mentions.push(match[2]); // The ID is in the second capturing group
      match = mentionRegex.exec(rawText);
    }

    // Replace markup with just the display name for the stored comment text
    // e.g. "Hello @[Rey Kenobi](123)" -> "Hello @Rey Kenobi"
    const cleanText = rawText.replace(mentionRegex, '@$1');

    commentMutation.mutate({ photoId, text: cleanText, mentions });

    setCommentText((prev) => ({
      ...prev,
      [photoId]: "",
    }));
  };

  const { data: photos = [], isLoading: isLoadingPhotos } = useQuery({
    queryKey: ['photos', userId],
    queryFn: () => fetchUserPhotos(userId),
    enabled: !!userId,
  });

  const { data: user, isLoading: isLoadingUser } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => fetchUser(userId),
    enabled: !!userId,
  });

  // Fetch all users for mention autocomplete
  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsers,
  });

  // Transform users for react-mentions
  const usersForMentions = allUsers.map(u => ({
    id: u._id,
    display: `${u.first_name} ${u.last_name} `
  }));

  const userName = user ? `${user.first_name} ${user.last_name} ` : '';
  const loading = isLoadingPhotos || isLoadingUser;

  useEffect(() => {
    if (photos.length > 0 && photoIndex !== undefined) {
      const index = parseInt(photoIndex, 10);
      if (!Number.isNaN(index) && index >= 0 && index < photos.length) {
        setCurrentIndex(index);
      }
    }
  }, [photos, photoIndex]);

  useEffect(() => {
    socket.on("connect", () => {
      console.log("Connected to socket:", socket.id);
    });

    socket.on("photo-like-updated", (data) => {
      console.log("Received update:", data);

      // Update only the affected photo's like list
      queryClient.setQueryData(['photos', userId], (oldPhotos) => {
        if (!oldPhotos) return oldPhotos;

        return oldPhotos.map(photo => (
          photo._id === data.photoId
            ? { ...photo, likes: data.likeList }
            : photo
        ));
      });
    });

    socket.on("new-comment", (data) => {
      console.log("Received new comment:", data);

      // Invalidate queries to force a refetch (robust fallback)
      queryClient.invalidateQueries(['photos', userId]);

      queryClient.setQueryData(['photos', userId], (oldPhotos) => {
        if (!oldPhotos) return oldPhotos;

        return oldPhotos.map(photo => {
          // Ensure ID comparison is safe (string vs string)
          if (photo._id.toString() === data.photoId.toString()) {
            // Check if comment already exists to prevent duplicates
            const commentExists = photo.comments.some(c => c._id.toString() === data.comment._id.toString());
            if (commentExists) return photo;

            return {
              ...photo,
              comments: [...photo.comments, data.comment]
            };
          }
          return photo;
        });
      });
    });

    socket.on("delete-comment", (data) => {
      console.log("Received delete comment:", data);
      queryClient.invalidateQueries(['photos', userId]);

      queryClient.setQueryData(['photos', userId], (oldPhotos) => {
        if (!oldPhotos) return oldPhotos;

        return oldPhotos.map(photo => {
          if (photo._id.toString() === data.photoId.toString()) {
            return {
              ...photo,
              comments: photo.comments.filter(c => c._id.toString() !== data.commentId.toString())
            };
          }
          return photo;
        });
      });
    });

    socket.on("delete-photo", (data) => {
      console.log("Received delete photo:", data);
      queryClient.invalidateQueries(['photos', userId]);

      queryClient.setQueryData(['photos', userId], (oldPhotos) => {
        if (!oldPhotos) return oldPhotos;
        return oldPhotos.filter(photo => photo._id.toString() !== data.photoId.toString());
      });
    });

    // Cleanup when component unmounts
    return () => {
      socket.off("photo-like-updated");
      socket.off("new-comment");
      socket.off("delete-comment");
      socket.off("delete-photo");
    };
  }, [userId, queryClient]);


  const formatDateTime = (dateTimeStr) => {
    const date = new Date(dateTimeStr);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      const newIndex = currentIndex - 1;
      setCurrentIndex(newIndex);
      navigate(`/photos/${userId}/${newIndex}`);
    }
  };

  const handleNext = () => {
    if (currentIndex < photos.length - 1) {
      const newIndex = currentIndex + 1;
      setCurrentIndex(newIndex);
      navigate(`/photos/${userId}/${newIndex}`);
    }
  };

  // Helper function to check if logged-in user liked a photo
  const checkIsLiked = (photo) => {
    if (!loggedInUser?._id) return false;

    const photoLikes = photo.likes?.map(id => id.toString()) || [];
    const userIdStr = loggedInUser._id.toString();
    return photoLikes.includes(userIdStr);
  };

  // Check if viewing own profile
  const isOwnProfile = loggedInUser?._id?.toString() === userId?.toString();

  // Styles for react-mentions
  const mentionStyle = {
    control: {
      backgroundColor: '#fff',
      fontSize: 14,
      fontWeight: 'normal',
    },
    '&singleLine': {
      display: 'inline-block',
      width: 180,
      highlighter: {
        padding: 1,
        border: '2px inset transparent',
      },
      input: {
        padding: 1,
        border: '2px inset',
      },
    },
    '&multiLine': {
      control: {
        fontFamily: 'monospace',
        minHeight: 63,
      },
      highlighter: {
        padding: 9,
        border: '1px solid transparent',
      },
      input: {
        padding: 9,
        border: '1px solid silver',
      },
    },
    suggestions: {
      list: {
        backgroundColor: 'white',
        border: '1px solid rgba(0,0,0,0.15)',
        fontSize: 14,
      },
      item: {
        padding: '5px 15px',
        borderBottom: '1px solid rgba(0,0,0,0.15)',
        '&focused': {
          backgroundColor: '#cee4e5',
        },
      },
    },
  };


  if (loading) {
    return <Typography variant="body1">Loading photos...</Typography>;
  }

  if (photos.length === 0) {
    return (
      <Typography variant="body1">
        No photos found for {userName || 'this user'}.
      </Typography>
    );
  }

  // Advanced Features: Single Photo with Stepper
  if (advancedFeaturesEnabled) {
    const photo = photos[currentIndex];
    const isLiked = checkIsLiked(photo);

    return (
      <div>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h4">Photos of {userName}</Typography>
          <Typography>Photo {currentIndex + 1} of {photos.length}</Typography>
        </Box>

        <Card style={{ marginBottom: '30px' }}>
          <CardMedia
            component="img"
            image={`/images/${photo.file_name}`}
            alt="User photo"
          />

          <CardContent>
            <Typography color="textSecondary">{formatDateTime(photo.date_time)}</Typography>

            {/* LIKE BUTTON */}
            <Box display="flex" alignItems="center" mt={2} mb={2} gap={2}>
              {!isOwnProfile && (
                <Button
                  variant="outlined"
                  color={isLiked ? "secondary" : "primary"}
                  onClick={() => likeMutation.mutate(photo._id)}
                >
                  {isLiked ? "Unlike" : "Like"}
                </Button>
              )}
              {photo.user_id.toString() === loggedInUser._id.toString() && (
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => deletePhotoMutation.mutate(photo._id)}
                >
                  Delete Photo
                </Button>
              )}


              <Typography>{photo.likes?.length || 0} likes</Typography>
            </Box>

            {/* Existing comments */}
            {photo.comments.length > 0 && (
              <div style={{ marginTop: '15px' }}>
                <Typography variant="h6">Comments:</Typography>

                {photo.comments.map((comment) => (
                  <div key={comment._id} style={{ marginBottom: '15px' }}>
                    <Divider style={{ marginBottom: '10px' }} />
                    <Typography variant="body2" color="textSecondary">
                      {formatDateTime(comment.date_time)} –{' '}
                      <Link to={`/users/${comment.user._id}`}>
                        {comment.user.first_name} {comment.user.last_name}
                      </Link>
                    </Typography>
                    <Typography style={{ marginTop: '5px' }}>{comment.comment}</Typography>

                    {comment.user._id.toString() === loggedInUser._id.toString() && (
                      <Button
                        size="small"
                        color="error"
                        onClick={() => deleteCommentMutation.mutate(comment._id)}
                      >
                        Delete
                      </Button>
                    )}


                  </div>
                ))}
              </div>
            )}

            {/* Add comment input */}
            <div style={{ marginTop: '20px' }}>
              <div style={{ marginBottom: '10px', border: '1px solid #ccc', borderRadius: '4px' }}>
                <MentionsInput
                  value={commentText[photo._id] || ""}
                  onChange={(e) => setCommentText(prev => ({ ...prev, [photo._id]: e.target.value }))}
                  style={mentionStyle}
                  placeholder="Add a comment (type @ to mention)"
                >
                  <Mention
                    trigger="@"
                    data={usersForMentions}
                    displayTransform={(id, display) => `@${display}`}
                    style={{ backgroundColor: '#cee4e5' }}
                  />
                </MentionsInput>
              </div>

              <Button
                variant="contained"
                onClick={() => handleCommentSubmit(photo._id)}
              >
                Post Comment
              </Button>
            </div>
          </CardContent>
        </Card>

        <Box display="flex" justifyContent="center" gap={2}>
          <Button disabled={currentIndex === 0} onClick={handlePrevious}>← Previous</Button>
          <Button disabled={currentIndex === photos.length - 1} onClick={handleNext}>Next →</Button>
        </Box>
      </div>
    );
  }

  // Original: All Photos View
  return (
    <div>
      <Typography variant="h4" gutterBottom>
        Photos of {userName}
      </Typography>

      {photos.map((photo) => {
        const isLiked = checkIsLiked(photo);

        return (
          <Card key={photo._id} style={{ marginBottom: '30px' }}>
            <CardMedia component="img" image={`/images/${photo.file_name}`} />

            <CardContent>
              <Typography color="textSecondary">
                {formatDateTime(photo.date_time)}
              </Typography>

              {/* LIKE BUTTON */}
              <Box display="flex" alignItems="center" mt={2} mb={2} gap={2}>
                {!isOwnProfile && (
                  <Button
                    variant="outlined"
                    color={isLiked ? "secondary" : "primary"}
                    onClick={() => likeMutation.mutate(photo._id)}
                  >
                    {isLiked ? "Unlike" : "Like"}
                  </Button>
                )}

                {photo.user_id.toString() === loggedInUser._id.toString() && (
                  <Button
                    variant="outlined"
                    color="error"
                    onClick={() => deletePhotoMutation.mutate(photo._id)}>
                    Delete Photo
                  </Button>
                )}

                <Typography>{photo.likes?.length || 0} likes</Typography>
              </Box>

              {photo.comments.length > 0 && (
                <div style={{ marginTop: '15px' }}>
                  <Typography variant="h6">Comments:</Typography>

                  {photo.comments.map((comment) => (
                    <div key={comment._id} style={{ marginBottom: '15px' }}>
                      <Divider style={{ marginBottom: '10px' }} />
                      <Typography variant="body2" color="textSecondary">
                        {formatDateTime(comment.date_time)} –{' '}
                        <Link to={`/users/${comment.user._id}`}>
                          {comment.user.first_name} {comment.user.last_name}
                        </Link>
                      </Typography>

                      <Typography style={{ marginTop: '5px' }}>
                        {comment.comment}
                      </Typography>

                      {comment.user._id.toString() === loggedInUser._id.toString() && (
                        <Button
                          size="small"
                          color="error"
                          onClick={() => deleteCommentMutation.mutate(comment._id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add comment input for EACH photo */}
              <div style={{ marginTop: '20px' }}>
                <div style={{ marginBottom: '10px', border: '1px solid #ccc', borderRadius: '4px' }}>
                  <MentionsInput
                    value={commentText[photo._id] || ""}
                    onChange={(e) => setCommentText(prev => ({ ...prev, [photo._id]: e.target.value }))}
                    style={mentionStyle}
                    placeholder="Add a comment (type @ to mention)"
                  >
                    <Mention
                      trigger="@"
                      data={usersForMentions}
                      displayTransform={(id, display) => `@${display}`}
                      style={{ backgroundColor: '#cee4e5' }}
                    />
                  </MentionsInput>
                </div>

                <Button
                  variant="contained"
                  onClick={() => handleCommentSubmit(photo._id)}
                >
                  Post Comment
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

UserPhotos.propTypes = {
  userId: PropTypes.string.isRequired,
  photoIndex: PropTypes.string,
};

UserPhotos.defaultProps = {
  photoIndex: undefined,
};

export default UserPhotos;