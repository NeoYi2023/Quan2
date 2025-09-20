import React from 'react';
import { List, Card, Tag } from 'antd';
import { News } from '../types/news';

export const NewsList: React.FC = () => {
  const news: News[] = [
    {
      id: 1,
      title: '《星辰》游戏发布重大更新',
      summary: '新版本带来全新剧情和游戏玩法...',
      date: '2024-03-20',
      category: '游戏更新',
      image: '/images/news1.jpg'
    },
    {
      id: 2,
      title: '2024年最值得期待的游戏大作',
      summary: '盘点即将发售的年度游戏大作...',
      date: '2024-03-19',
      category: '游戏前瞻',
      image: '/images/news2.jpg'
    }
  ];

  return (
    <List
      grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 3, xl: 4, xxl: 4 }}
      dataSource={news}
      renderItem={(item) => (
        <List.Item>
          <Card
            hoverable
            cover={<img alt={item.title} src={item.image} />}
          >
            <Card.Meta
              title={item.title}
              description={
                <div>
                  <p>{item.summary}</p>
                  <div style={{ marginTop: 8 }}>
                    <Tag color="blue">{item.category}</Tag>
                    <span style={{ marginLeft: 8 }}>{item.date}</span>
                  </div>
                </div>
              }
            />
          </Card>
        </List.Item>
      )}
    />
  );
}; 